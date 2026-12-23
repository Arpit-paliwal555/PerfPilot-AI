export default [
  {
    files: ["src/**/*.jsx"],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { "no-debugger": "error", "no-unreachable": "error" },
  },
];
