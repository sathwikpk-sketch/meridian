import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/**', 'public/vendor/**', 'coverage/**', 'sbom.json'] },
  { files: ['src/**/*.js', 'scripts/**/*.js', 'test/**/*.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.node } },
    rules: { ...js.configs.recommended.rules, 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }], 'no-eval': 'error', 'no-implied-eval': 'error', 'no-new-func': 'error', eqeqeq: ['error', 'always', { null: 'ignore' }], 'no-empty': ['error', { allowEmptyCatch: true }], 'prefer-const': 'error' } },
  // Browser-test script: its page.evaluate() callbacks run inside the page, so browser globals are legitimate there.
  { files: ['scripts/browser-tests.js'], languageOptions: { globals: { ...globals.node, ...globals.browser, axe: 'readonly' } } },
  // Browser code is one large IIFE written before this lint existed: enforce the SECURITY rules strictly, style rules loosely.
  { files: ['public/assets/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: { ...globals.browser, THREE: 'readonly' } },
    rules: { 'no-eval': 'error', 'no-implied-eval': 'error', 'no-new-func': 'error', 'no-script-url': 'error', 'no-with': 'error', 'no-debugger': 'error', 'no-dupe-keys': 'error', 'no-unreachable': 'error', 'no-const-assign': 'error' } },
];
