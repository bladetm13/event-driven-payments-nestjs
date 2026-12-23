import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import pg from 'pg';
import { beginTestTransaction, type TestTransaction } from '../../db/test-transaction.js';
import type { Db } from '../../db/client.js';
import { HttpError } from '../errors.js';
import type { Logger } from '../logger.js';

const TEST_TRANSACTION_HEADER = 'x-test-transaction';

/** A test transaction that no marked request used for this long is rolled back. */
const IDLE_MS = 60_000;

export type TestTransactionsOptions = {
  databaseUrl: string;
  logger: Pick<Logger, 'warn'>;
  /** Opens the connection of a test transaction. Default: a new `pg.Client` of `databaseUrl`. */
  connect?: () => Promise<pg.Client>;
  idleMs?: number;
};

export type TestTransactions = {
  /** The routes `/test-transactions` and the binding of marked requests. Mount before Nest. */
  middleware: RequestHandler;
  /** The database of the marked request that is being handled, if any. */
  currentDb(): Db | undefined;
};

type Entry = { transaction: TestTransaction; inFlight: number; timer?: NodeJS.Timeout };

/**
 * The test transaction switch (TEST_TRANSACTIONS, ADR-0014). Build it per app, only when the
 * switch is on: it opens test transactions on request and binds every request that carries
 * `X-Test-Transaction` to one of them.
 */
export function createTestTransactions(options: TestTransactionsOptions): TestTransactions {
  const { databaseUrl, logger, idleMs = IDLE_MS } = options;
  const open = new Map<string, Entry>();
  const storage = new AsyncLocalStorage<Db>();

  const connect =
    options.connect ??
    (async () => {
      const client = new pg.Client({ connectionString: databaseUrl });
      // An idle client that loses its connection emits 'error'; without a listener the process dies.
      client.on('error', (err) => {
        logger.warn({ err }, 'Test transaction connection failed');
      });
      await client.connect();
      return client;
    });

  function close(id: string, entry: Entry): Promise<void> {
    if (entry.timer) clearTimeout(entry.timer);
    open.delete(id);
    return entry.transaction.rollback();
  }

  function armIdleTimer(id: string, entry: Entry): void {
    if (entry.timer) clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      close(id, entry).catch((err: unknown) => {
        logger.warn({ err }, 'Idle test transaction rollback failed');
      });
    }, idleMs);
    entry.timer.unref();
  }

  const router = Router();

  router.post('/test-transactions', (_req, res) => {
    const id = randomUUID();
    const entry: Entry = { transaction: beginTestTransaction(connect), inFlight: 0 };
    open.set(id, entry);
    armIdleTimer(id, entry);
    res.status(201).json({ id });
  });

  router.delete('/test-transactions/:id', async (req, res) => {
    const id = req.params.id;
    const entry = open.get(id);
    if (!entry) throw HttpError.notFound();
    await close(id, entry);
    res.status(204).end();
  });

  router.use((req, res, next) => {
    const id = req.get(TEST_TRANSACTION_HEADER);
    if (id === undefined) {
      next();
      return;
    }
    const entry = open.get(id);
    if (!entry) {
      throw HttpError.badRequest(
        'unknown_test_transaction',
        'The test transaction of X-Test-Transaction is not open',
      );
    }
    if (entry.timer) clearTimeout(entry.timer);
    entry.inFlight += 1;
    res.once('close', () => {
      entry.inFlight -= 1;
      if (entry.inFlight === 0 && open.get(id) === entry) armIdleTimer(id, entry);
    });
    storage.run(entry.transaction.db, next);
  });

  return { middleware: router, currentDb: () => storage.getStore() };
}
