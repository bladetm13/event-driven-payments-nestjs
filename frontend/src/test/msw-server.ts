import type { RequestHandler } from 'msw';
import { setupServer } from 'msw/node';

// Every `get<Tag>Mock()` that orval generated from openapi.yaml, so a new tag needs no edit here.
const generated = import.meta.glob<Record<string, unknown>>('../api/generated/**/*.msw.ts', {
  eager: true,
});

const handlers = Object.values(generated).flatMap((module) =>
  Object.entries(module)
    // `get<Tag>Mock` returns the handlers; `get<Op>ResponseMock` returns fake data, not handlers.
    .filter(
      ([name, value]) =>
        /^get[A-Z]\w*Mock$/.test(name) &&
        !name.endsWith('ResponseMock') &&
        typeof value === 'function',
    )
    .flatMap(([, factory]) => (factory as () => RequestHandler[])()),
);

export const server = setupServer(...handlers);
