import js from "@eslint/js";
import ts from "typescript-eslint";
export default ts.config({ ignores: [".next/**", "next-env.d.ts"] }, js.configs.recommended, ...ts.configs.recommended, {
  files: ["**/*.{ts,tsx}"],
  rules: { "no-undef": "off", "@typescript-eslint/no-explicit-any": "off", "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }] },
}, { files: ["**/*.mjs"], languageOptions: { globals: { process: "readonly" } } });
