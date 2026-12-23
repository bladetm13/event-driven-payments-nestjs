type DevAction = 'load the fixtures' | 'reset the database';

/**
 * Throws in production, before any connection. The fixtures hold accounts with a known password
 * and the reset drops every table. Node prints the uncaught error on standard error and exits 1.
 */
export function refuseProduction(nodeEnv: string, action: DevAction): void {
  if (nodeEnv === 'production') {
    throw new Error(`Refusing to ${action}: NODE_ENV is production`);
  }
}
