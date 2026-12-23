import js from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

export function createBaseConfig() {
  return tseslint.config(
    js.configs.recommended,
    ...tseslint.configs.recommended,
    eslintConfigPrettier,
    {
      languageOptions: {
        globals: {
          ...globals.node,
          ...globals.es2022,
        },
      },
      rules: {
        "no-console": ["warn", { allow: ["warn", "error"] }],
        "@typescript-eslint/no-unused-vars": [
          "error",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
        "@typescript-eslint/no-explicit-any": "error",
      },
    },
  );
}

export default createBaseConfig;
