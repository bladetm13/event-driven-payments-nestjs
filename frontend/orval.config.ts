import { defineConfig } from 'orval';

// contract/openapi.yaml at the repository root: containers mount it at /contract, CI sets
// CONTRACT_FILE. The frontend still builds without the backend folder.
const input = { target: process.env.CONTRACT_FILE ?? '/contract/openapi.yaml' };

// Generates from the contract the typed API client, TanStack Query hooks, MSW mocks and the Zod
// schemas that forms validate with. Output in src/api/generated/ is never hand-edited.
// After the contract changes, run `make fe-api`.
export default defineConfig({
  api: {
    input,
    output: {
      mode: 'tags-split',
      target: './src/api/generated',
      schemas: './src/api/generated/models',
      client: 'react-query',
      httpClient: 'fetch',
      mock: true,
      // The zod output has its own folder; cleaning it here would delete it on every run.
      clean: ['./src/api/generated/**/*', '!./src/api/generated/zod/**'],
      override: {
        mutator: { path: './src/api/http.ts', name: 'http' },
        // Calls return the 2xx body itself. Errors are thrown as ApiError, never returned.
        fetch: { includeHttpResponseReturnType: false },
        // Mocks return the contract's `example` values, so screens and Scalar show the same data.
        // A schema without an example still gets a random value.
        mock: { useExamples: true },
      },
    },
  },
  // Forms take their field constraints from these schemas, never from hand-written rules.
  zod: {
    input,
    output: {
      mode: 'tags-split',
      target: './src/api/generated/zod',
      client: 'zod',
      fileExtension: '.zod.ts',
      clean: true,
    },
  },
});
