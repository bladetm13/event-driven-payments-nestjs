import { HttpResponse } from 'msw';
import { STATUS_TEXT } from './status-text';

/**
 * A contract-valid Problem Details response for MSW handlers, like the backend error handler sends.
 * Use it for error states in MSW handlers: `() => problem(404, 'not_found')`.
 */
export function problem(
  status: number,
  code: string,
  detail = `${code} (test)`,
  extensions: Record<string, unknown> = {},
) {
  return HttpResponse.json(
    {
      type: 'about:blank',
      title: STATUS_TEXT[status] ?? 'Error',
      status,
      detail,
      instance: '/test',
      code,
      ...extensions,
    },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );
}
