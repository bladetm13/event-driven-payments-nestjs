// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const rateLimitMessage =
  'Build a rate limit through the RATE_LIMIT factory of CoreModule (core/tokens.js), so RATE_LIMITS_OFF reaches it (ADR-0009).';
const rateLimitLibrary = { name: 'express-rate-limit', message: rateLimitMessage };

export default tseslint.config(
  { ignores: ['dist/', 'reports/', 'drizzle/'] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': 'error',
      eqeqeq: ['error', 'always'],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // Nest modules are empty classes that only carry the @Module decorator.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // supertest types res.body as any. Assertions on it are the point of a test.
    files: ['**/*.test.ts', 'acceptance-tests/**/*.ts', 'test-support/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
    },
  },
  {
    files: ['**/*.js', '**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    // Every rate limit must honour RATE_LIMITS_OFF (ADR-0009): only the factory imports the library.
    files: ['src/**/*.ts'],
    ignores: ['src/shared/middleware/rate-limit.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: [rateLimitLibrary] }],
    },
  },
  {
    // A later block replaces the rule, so it repeats the library ban; modules also skip the factory module.
    files: ['src/modules/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [rateLimitLibrary],
          patterns: [
            {
              group: ['**/shared/middleware/rate-limit.js', '**/shared/middleware/rate-limit'],
              message: rateLimitMessage,
            },
          ],
        },
      ],
    },
  },
  prettier,
);
