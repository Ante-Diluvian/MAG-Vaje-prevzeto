// ESLint za MegaLinter (TYPESCRIPT_ES) nad vso kodo TypeScript: frontend, e2e in mcp-server.
const tsParser = require('@typescript-eslint/parser');
const tsPlugin = require('@typescript-eslint/eslint-plugin');

module.exports = [
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/.angular/**', '**/coverage/**'],
  },
  {
    files: ['**/*.ts'],
    languageOptions: { parser: tsParser, ecmaVersion: 'latest', sourceType: 'module' },
    plugins: { '@typescript-eslint': tsPlugin },
    rules: {
      // potencialne napake
      'no-unreachable': 'error', // koda za return, throw, break
      'no-empty': ['error', { allowEmptyCatch: false }], // prazen blok, tudi catch
      'no-useless-catch': 'error', // catch, ki izjemo samo vrže naprej
      'preserve-caught-error': 'error', // nova izjema v catch brez { cause }
      'no-unsafe-finally': 'error',
      'no-fallthrough': 'error',
      'no-constant-condition': 'error',
      'no-self-assign': 'error',
      'no-dupe-else-if': 'error',
      'no-unsafe-optional-chaining': 'error',
      // vzdržljivost
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', caughtErrors: 'all', caughtErrorsIgnorePattern: '^_' },
      ],
      complexity: ['error', 10],
      'max-depth': ['error', 4],
      'max-params': ['error', 5],
    },
  },
];
