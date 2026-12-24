import parser from "@typescript-eslint/parser";
export default [
  {
    files: ["src/**/*.tsx"],
    languageOptions: { parser },
    rules: { "no-debugger": "error", "no-unreachable": "error" },
  },
];
