import { tanstackConfig } from '@tanstack/eslint-config'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'

// src/ui holds copies from the BPS design system; fix them there.
export default defineConfig([
  globalIgnores(['dist/**', 'src/generated/**', 'src/routeTree.gen.ts', 'src/ui/**', '*.mjs']),
  ...tanstackConfig,
  reactHooks.configs.flat['recommended-latest'],
  {
    // Off: style only, the code here was written with other habits.
    rules: {
      'import/consistent-type-specifier-style': 'off',
      'import/order': 'off',
      'sort-imports': 'off',
      '@typescript-eslint/array-type': 'off',
      '@typescript-eslint/method-signature-style': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': 'error',
    },
  },
  {
    files: ['tests/**'],
    rules: {
      '@typescript-eslint/no-unnecessary-condition': 'off',
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
      // A focused or skipped test hides others. skipIf(!BUILT) is fine: CI runs those in test:built.
      'no-restricted-properties': ['error', ...['test', 'it', 'describe'].flatMap((object) =>
        ['only', 'skip', 'todo'].map((property) => ({ object, property })))],
    },
  },
])
