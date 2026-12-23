import { drizzle } from 'drizzle-orm/node-postgres';
import type { Client, Pool, PoolClient, QueryConfig, QueryResult } from 'pg';
import type { Db } from './client.js';
import * as schema from './schema.js';

/** The longest a statement waits for the one connection of a test transaction. */
const WAIT_MS = 10_000;
const WAIT_MESSAGE =
  'Test transaction: a query waited 10 s for the connection. Code inside db.transaction() may use db instead of tx.';
const CLOSED_MESSAGE = 'Test transaction is rolled back';
const STATEMENT_SAVEPOINT = 'test_statement';
const TRANSACTION_SAVEPOINT = 'test_transaction';

type Connection = PoolClient | Client;
type QueryInput = string | QueryConfig;

export type TestTransaction = {
  /** The database of the test: same type as the app database. */
  readonly db: Db;
  /** Rolls back and gives the connection back. A second call does nothing. */
  rollback(): Promise<void>;
};

/** What Drizzle reads of a pool: `query()`, and `connect()` for `db.transaction()`. */
type PoolLike = {
  query(input: QueryInput, values?: unknown[]): Promise<QueryResult>;
  connect(): Promise<{
    query(input: QueryInput, values?: unknown[]): Promise<QueryResult>;
    release(): void;
  }>;
};

/**
 * Drizzle opens `db.transaction()` on a client whose class name contains "Pool" by calling
 * `connect()`, so this class name is part of the contract with Drizzle.
 */
class TestTransactionPool {
  constructor(private readonly handlers: PoolLike) {}

  query(input: QueryInput, values?: unknown[]) {
    return this.handlers.query(input, values);
  }

  connect() {
    return this.handlers.connect();
  }
}

function toConfig(input: QueryInput): QueryConfig {
  return typeof input === 'string' ? { text: input } : input;
}

async function closeConnection(connection: Connection, failed: boolean): Promise<void> {
  if ('release' in connection) {
    connection.release(failed);
  } else {
    await connection.end();
  }
}

/**
 * One connection, one open transaction (`BEGIN` is sent right before the first statement).
 * Every statement of the app outside its own transaction runs in a savepoint, so a failed
 * statement never aborts the test transaction. Every `db.transaction()` of the app is a
 * savepoint. One statement or app transaction runs at a time, in arrival order.
 */
export function beginTestTransaction(connect: () => Promise<Connection>): TestTransaction {
  let connection: Connection | undefined;
  let closed = false;
  let rollbackDone: Promise<void> | undefined;
  let busy = false;
  const waiters: { grant: () => void }[] = [];

  function makeRelease(): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const next = waiters.shift();
      if (next) next.grant();
      else busy = false;
    };
  }

  function acquire(timeoutMs: number | undefined): Promise<() => void> {
    if (!busy) {
      busy = true;
      return Promise.resolve(makeRelease());
    }
    return new Promise((resolve, reject) => {
      const waiter = {
        grant: () => {
          if (timer) clearTimeout(timer);
          resolve(makeRelease());
        },
      };
      const timer =
        timeoutMs === undefined
          ? undefined
          : setTimeout(() => {
              waiters.splice(waiters.indexOf(waiter), 1);
              reject(new Error(WAIT_MESSAGE));
            }, timeoutMs);
      waiters.push(waiter);
    });
  }

  /** Call only while holding the connection. */
  async function openConnection(): Promise<Connection> {
    if (closed) throw new Error(CLOSED_MESSAGE);
    if (connection) return connection;
    const opened = await connect();
    try {
      await opened.query('BEGIN');
    } catch (err) {
      await closeConnection(opened, true).catch(() => undefined);
      throw err;
    }
    connection = opened;
    return opened;
  }

  async function runStatement(
    conn: Connection,
    input: QueryInput,
    values: unknown[] | undefined,
  ): Promise<QueryResult> {
    await conn.query(`SAVEPOINT ${STATEMENT_SAVEPOINT}`);
    let result: QueryResult;
    try {
      result = await conn.query(toConfig(input), values);
    } catch (err) {
      try {
        await conn.query(`ROLLBACK TO SAVEPOINT ${STATEMENT_SAVEPOINT}`);
        await conn.query(`RELEASE SAVEPOINT ${STATEMENT_SAVEPOINT}`);
      } catch {
        // A broken connection fails the next statement too; the original error matters.
      }
      throw err;
    }
    await conn.query(`RELEASE SAVEPOINT ${STATEMENT_SAVEPOINT}`);
    return result;
  }

  /** Inside an app transaction: BEGIN, COMMIT and ROLLBACK of Drizzle become a savepoint. */
  async function runInTransaction(
    conn: Connection,
    input: QueryInput,
    values: unknown[] | undefined,
  ): Promise<QueryResult> {
    // Drizzle sends `begin` with a config tail (`begin isolation level serializable`), so every
    // begin maps. Only a bare commit or rollback maps; `rollback to savepoint spN` passes through.
    const text = toConfig(input).text;
    const command = /^\s*begin\b/i.test(text)
      ? 'begin'
      : /^\s*(commit|rollback)\s*;?\s*$/i.exec(text)?.[1]?.toLowerCase();
    if (command === 'begin') return conn.query(`SAVEPOINT ${TRANSACTION_SAVEPOINT}`);
    if (command === 'commit') return conn.query(`RELEASE SAVEPOINT ${TRANSACTION_SAVEPOINT}`);
    if (command === 'rollback') {
      const result = await conn.query(`ROLLBACK TO SAVEPOINT ${TRANSACTION_SAVEPOINT}`);
      await conn.query(`RELEASE SAVEPOINT ${TRANSACTION_SAVEPOINT}`);
      return result;
    }
    return conn.query(toConfig(input), values);
  }

  const pool = new TestTransactionPool({
    async query(input, values) {
      const release = await acquire(WAIT_MS);
      try {
        return await runStatement(await openConnection(), input, values);
      } finally {
        release();
      }
    },
    async connect() {
      const release = await acquire(WAIT_MS);
      let conn: Connection;
      try {
        conn = await openConnection();
      } catch (err) {
        release();
        throw err;
      }
      return {
        query: (input, values) => runInTransaction(conn, input, values),
        release,
      };
    },
  });

  async function doRollback(): Promise<void> {
    const release = await acquire(undefined);
    try {
      closed = true;
      const conn = connection;
      connection = undefined;
      if (!conn) return;
      try {
        await conn.query('ROLLBACK');
      } catch (err) {
        await closeConnection(conn, true).catch(() => undefined);
        throw err;
      }
      await closeConnection(conn, false);
    } finally {
      release();
    }
  }

  return {
    // The cast is the one place where a pool of one connection stands in for a `pg.Pool`.
    db: drizzle({ client: pool as unknown as Pool, schema }),
    rollback() {
      rollbackDone ??= doRollback();
      return rollbackDone;
    },
  };
}

/** A Db that sends every call to the Db that `resolve()` returns at the moment of the call. */
export function forwardingDb(resolve: () => Db): Db {
  return new Proxy({} as Db, {
    has: (_target, property) => Reflect.has(resolve(), property),
    getPrototypeOf: () => Reflect.getPrototypeOf(resolve()),
    get(_target, property) {
      const target = resolve();
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === 'function'
        ? (value as (...args: unknown[]) => unknown).bind(target)
        : value;
    },
  });
}
