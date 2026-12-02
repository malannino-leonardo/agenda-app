import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';

// Security-focused lint rules (see docs/SECURITY.md). Style rules are intentionally not enabled here.
const noHtmlAssign = (property) => ({
  selector: `AssignmentExpression[left.type='MemberExpression'][left.property.name='${property}']`,
  message: `Assigning to ${property} is forbidden: it is an HTML injection sink. Use DOM APIs or JSX.`,
});

export default [
  { linterOptions: { reportUnusedDisableDirectives: 'off' } },
  { ignores: ['dist', 'node_modules', 'scratch', '*.config.js'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    // react-hooks is registered only so existing eslint-disable comments for its rules resolve
    plugins: { react, 'react-hooks': reactHooks },
    rules: {
      'react/no-danger': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        noHtmlAssign('innerHTML'),
        noHtmlAssign('outerHTML'),
        {
          selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
          message: 'insertAdjacentHTML is forbidden: it is an HTML injection sink.',
        },
      ],
    },
  },
];
