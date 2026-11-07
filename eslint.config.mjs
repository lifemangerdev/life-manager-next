// Code checker: run `npm run lint`. Catches real bugs (hooks used wrongly,
// unreachable code, duplicate keys), not style.
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['.next/**', 'out/**', 'android/**', 'node_modules/**', 'public/**', 'supabase/**', '*.config.*'] },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    // old `eslint-disable @next/next/...` comments name this rule; a stub keeps them valid
    plugins: { '@typescript-eslint': tseslint.plugin, 'react-hooks': reactHooks,
      '@next/next': { rules: { 'no-img-element': { create: () => ({}) } } } },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-self-assign': 'error',
      'no-self-compare': 'error',
      'no-dupe-else-if': 'error',
      'no-duplicate-case': 'error',
      'no-constant-binary-expression': 'error',
      'no-unsafe-finally': 'error',
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'no-cond-assign': ['error', 'except-parens'],
    },
  },
);
