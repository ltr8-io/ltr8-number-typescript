// @ts-check
import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', '.references/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['*.js', '*.ts'],
        },
        // This file is linted under the default project, which carries no Node types, so
        // import.meta.dirname types as `any` here even though it is a real Node 20.11+ API.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // A check never throws for a value's shape and catches nothing, so that a stack overflow or a
    // bug of the library is never turned into false (the third rule of the fix round). No source
    // file of the library holds a try: each read judges a text into a fault, and each check and
    // quiet read answers from the fault.
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TryStatement',
          message:
            'A check catches nothing (rule 3): judge the value into a fault and answer from it.',
        },
      ],
    },
  },
);
