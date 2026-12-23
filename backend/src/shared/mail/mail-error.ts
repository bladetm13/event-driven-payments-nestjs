/**
 * Reduces a mail error to fields that are safe to log. A nodemailer error can carry recipient
 * addresses in `rejected`, `rejectedErrors`, `response` and `message` (the raw SMTP reply),
 * so none of them is copied.
 */
export function safeMailError(err: unknown): {
  name?: string;
  code?: unknown;
  originalCode?: unknown;
  responseCode?: unknown;
  command?: unknown;
} {
  if (typeof err !== 'object' || err === null) return {};
  const fields = err as Record<string, unknown>;
  return {
    name: typeof fields.name === 'string' ? fields.name : undefined,
    code: fields.code,
    originalCode: fields.originalCode,
    responseCode: fields.responseCode,
    command: fields.command,
  };
}
