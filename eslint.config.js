import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Tout ce qui n'existe que dans un navigateur (window, document, AudioContext, performance...).
const domGlobals = Object.keys(globals.browser).filter((name) => !(name in globals.es2023));

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'coverage', 'playwright-report', 'test-results', '.claude'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // Le moteur est pur : ni React, ni DOM, ni lecture d'horloge.
    files: ['src/engine/**/*.{ts,tsx}'],
    ignores: ['src/engine/**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(react|react-dom|zustand)(/.*)?$',
              message: 'src/engine doit rester indépendant de React.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...domGlobals.map((name) => ({
          name,
          message: 'src/engine ne doit utiliser ni le DOM ni les API du navigateur.',
        })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'Le temps est fourni au moteur.' },
        { object: 'globalThis', property: 'window', message: 'Pas de DOM dans src/engine.' },
        { object: 'globalThis', property: 'document', message: 'Pas de DOM dans src/engine.' },
      ],
    },
  },
);
