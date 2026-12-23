// @ts-check
import { readdirSync } from 'node:fs';
import path from 'node:path';
import js from '@eslint/js';
import pluginQuery from '@tanstack/eslint-plugin-query';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Boundaries of ADR-0006. The feature modules are the folders of src/modules/, read when the
// config loads, so a new module needs no change here. `../` is banned because a pattern sees only
// the import text, not the folder it resolves to: a file leaves its folder only through `@/`.
const modulesDir = path.join(import.meta.dirname, 'src/modules');
/** @returns {string[]} */
const readModules = () => {
  try {
    return readdirSync(modulesDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch (error) {
    // No src/modules/ yet: there is no module to bound. Any other error must not switch the
    // boundaries off silently.
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return [];
    throw error;
  }
};
const featureModules = readModules();
/** @param {string} text */
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Every extension ESLint lints in src/ (typescript-eslint adds .mts and .cts): a boundary that
// matched only .ts and .tsx would let a .mts file import anything.
const CODE = '{ts,tsx,mts,cts,js,jsx,mjs,cjs}';

// A path that climbs out (../) or starts at a root (/app/src/..., /src/..., file:) also resolves,
// so it would reach any folder past the @/ patterns below.
const PARENT = {
  regex: '(^|/)\\.\\.(/|$)|^(/|file:)',
  caseSensitive: true,
  message:
    'Leave the folder of a file only through the @/ alias, never with ../ or a path from a root, so the boundary rules can check the import.',
};
// Code that is not a test never imports a unit test file: a *.test.* file may use @/test/.
const TEST_FILE = {
  regex: '\\.test(\\.|$)',
  caseSensitive: true,
  message: 'Code that is not a unit test never imports a unit test file.',
};
const MODULE_MESSAGE =
  'A feature module imports from outside its folder only @/shared/, @/api/, @/shadcn/ and, in unit tests, @/test/. Code two modules need moves to src/shared/.';
const STATIC_MESSAGE =
  'A feature module, src/shared/ and src/api/ load own code only with static imports, which the boundary rules check. Only the route tree in src/app/ uses import().';
// State rules (ADR-0007): shared client state lives in a Zustand store, and the session store
// keeps the access JWT only in memory.
const STATE_MESSAGE =
  'Shared client state lives in a Zustand store (ADR-0007), never in a hand-written store with useSyncExternalStore. State of one component stays in useState.';
// An Identifier selector matches an import specifier and React.useSyncExternalStore alike.
const STATE_SYNTAX = {
  selector: "Identifier[name='useSyncExternalStore']",
  message: STATE_MESSAGE,
};
const SESSION_MESSAGE =
  'The session store holds the access JWT, which lives only in memory (ADR-0007): no Zustand middleware, Web Storage or cookie here.';
const SESSION_MIDDLEWARE = {
  regex: '^zustand/middleware(/|$)',
  caseSensitive: true,
  message: SESSION_MESSAGE,
};
const SESSION_SYNTAX = [
  {
    selector: 'Identifier[name=/^(localStorage|sessionStorage|indexedDB)$/]',
    message: SESSION_MESSAGE,
  },
  { selector: "MemberExpression[property.name='cookie']", message: SESSION_MESSAGE },
];
const STATIC = [
  'error',
  { selector: 'ImportExpression', message: STATIC_MESSAGE },
  {
    selector: "CallExpression[callee.object.type='MetaProperty'][callee.property.name=/^glob/]",
    message: STATIC_MESSAGE,
  },
  // Vite bundles the target of new Worker(new URL(...)) with its imports, past every import rule.
  { selector: 'NewExpression[callee.name=/^(Shared)?Worker$/]', message: STATIC_MESSAGE },
  STATE_SYNTAX,
];
/** @param {string[]} allowed */
const sharedBoundary = (allowed) => ({
  regex: `^@/(?!(${allowed.join('|')})(/|$))`,
  caseSensitive: true,
  message:
    'src/shared/ and src/api/ import through @/ only @/shared/, @/api/, @/shadcn/ and, in unit tests, @/test/; never src/modules/ or src/app/. Code two modules need moves to src/shared/.',
});
/**
 * @param {string} name
 * @param {string[]} allowed
 */
const moduleBoundary = (name, allowed) => ({
  regex: `^@/(?!(modules/${escapeRegex(name)}|${allowed.join('|')})(/|$))`,
  caseSensitive: true,
  message: MODULE_MESSAGE,
});

export default tseslint.config(
  // Generated code (orval, shadcn) is never hand-edited, so it is not linted.
  {
    ignores: ['dist/', 'src/api/generated/', 'src/shadcn/', 'test-results/', 'playwright-report/'],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y, '@tanstack/query': pluginQuery },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      ...pluginQuery.configs.recommended.rules,
      'no-console': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  // A test helper file (__tests__/test-utils.ts(x), TC-TEST-03) counts as unit test code.
  {
    files: [
      '**/*.test.{ts,tsx}',
      '**/__tests__/test-utils.{ts,tsx}',
      'acceptance-tests/**/*.ts',
      'vitest.setup.ts',
    ],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: ['*.config.ts', 'acceptance-tests/**/*.ts', 'scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  // Playwright fixtures call their argument `use`, which is no React hook.
  {
    files: ['acceptance-tests/**/*.ts'],
    rules: { 'react-hooks/rules-of-hooks': 'off' },
  },
  // Every UI scenario test runs in its own test transaction only through the shared fixture.
  {
    files: ['acceptance-tests/**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@playwright/test',
              importNames: ['test'],
              message:
                'A UI scenario test imports test from acceptance-tests/support/test-transaction.ts, so it runs in its own test transaction (TC-TEST-07, ADR-0014).',
            },
          ],
        },
      ],
    },
  },
  // Command-line scripts report to the terminal.
  {
    files: ['scripts/**/*.mjs'],
    rules: { 'no-console': 'off' },
  },
  // Plain JS is outside every tsconfig, so type-aware rules cannot run on it.
  {
    files: ['**/*.{js,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  // Boundary "parent": no file in src/ leaves its folder with ../ or a path from a root.
  {
    files: [`src/**/*.${CODE}`],
    rules: {
      'no-restricted-imports': ['error', { patterns: [PARENT] }],
      'no-restricted-syntax': ['error', STATE_SYNTAX],
    },
  },
  // Boundary "shared and api": they never reach a feature module or the app. An allow-list, as
  // for the modules: the rule sees the raw import text, so a deny-list misses `@/./app/router`.
  {
    files: [`src/shared/**/*.${CODE}`, `src/api/**/*.${CODE}`],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [PARENT, TEST_FILE, sharedBoundary(['shared', 'api', 'shadcn'])] },
      ],
      'no-restricted-syntax': STATIC,
    },
  },
  // Their unit tests and test helper files may also use the test helpers.
  {
    files: [
      `src/shared/**/*.test.${CODE}`,
      `src/api/**/*.test.${CODE}`,
      'src/shared/**/__tests__/test-utils.{ts,tsx}',
      'src/api/**/__tests__/test-utils.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [PARENT, sharedBoundary(['shared', 'api', 'shadcn', 'test'])] },
      ],
    },
  },
  // The session store (ADR-0007): no middleware, Web Storage or cookie. The glob does not match
  // its unit test.
  {
    files: [`src/shared/stores/session-store.${CODE}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            PARENT,
            TEST_FILE,
            sharedBoundary(['shared', 'api', 'shadcn']),
            SESSION_MIDDLEWARE,
          ],
        },
      ],
      'no-restricted-syntax': [...STATIC, ...SESSION_SYNTAX],
    },
  },
  // One block per feature module, then one for its unit tests and test helper files, which may
  // also use @/test/.
  // A later block replaces the options of the same rule, so the test block comes after.
  ...featureModules.flatMap((name) => [
    {
      files: [`src/modules/${name}/**/*.${CODE}`],
      rules: {
        'no-restricted-imports': [
          'error',
          { patterns: [PARENT, TEST_FILE, moduleBoundary(name, ['shared', 'api', 'shadcn'])] },
        ],
        'no-restricted-syntax': STATIC,
      },
    },
    {
      files: [
        `src/modules/${name}/**/*.test.${CODE}`,
        `src/modules/${name}/**/__tests__/test-utils.{ts,tsx}`,
      ],
      rules: {
        'no-restricted-imports': [
          'error',
          { patterns: [PARENT, moduleBoundary(name, ['shared', 'api', 'shadcn', 'test'])] },
        ],
      },
    },
  ]),
  prettier,
);
