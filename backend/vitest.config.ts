import { configDefaults, defineConfig } from 'vitest/config';

const databaseProject = {
  globalSetup: ['test-support/global-setup.ts'],
  setupFiles: ['test-support/setup.ts'],
  // Each test runs in its own test transaction (ADR-0014), so files run in parallel (S3-77).
  fileParallelism: true,
};

// The slow scenario tests of the dev tooling and the test tooling (TC-TEST-08, ADR-0015). The daily
// run (make scenarios, make be-scenarios) leaves them out; make scenarios-all, CI and make evidence
// run them. A file joins or leaves this list only through a requirement that names it.
const slowScenarioFiles = [
  'acceptance-tests/dev-tooling/11-dev-db-lifecycle.test.ts',
  'acceptance-tests/dev-tooling/12-test-stack-rate-limits.test.ts',
  'acceptance-tests/dev-tooling/15-contract-coverage.test.ts',
];

export default defineConfig({
  test: {
    // Test file:line in the JSON report: the evidence page links to it.
    includeTaskLocation: true,
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          // Unit tests sit in __tests__ next to the code they test (S3-22).
          include: ['src/**/__tests__/**/*.test.ts', 'test-support/**/__tests__/**/*.test.ts'],
          // Integration tests live in __tests__ too; the int project runs them against the database.
          exclude: [...configDefaults.exclude, 'src/**/*.int.test.ts'],
        },
      },
      {
        extends: true,
        // The last integration tests, until a slice turns them into scenarios (TODO S3-52).
        test: { name: 'int', include: ['src/**/*.int.test.ts'], ...databaseProject },
      },
      {
        // Scenario tests: written by slice-scenario-tester from the spec, never by developers.
        // The daily run. A full run ends with the contract coverage check (ADR-0010).
        extends: true,
        test: {
          name: 'scenario',
          include: ['acceptance-tests/**/*.test.ts'],
          exclude: [...configDefaults.exclude, ...slowScenarioFiles],
          ...databaseProject,
          globalSetup: [...databaseProject.globalSetup, 'test-support/contract-coverage-setup.ts'],
        },
      },
      {
        // The slow set: the seven contract checks still run on every exchange (setup.ts); its
        // exchanges count for no pair, because a pair must come from the daily run (ADR-0015).
        extends: true,
        test: { name: 'scenario-slow', include: slowScenarioFiles, ...databaseProject },
      },
    ],
  },
});
