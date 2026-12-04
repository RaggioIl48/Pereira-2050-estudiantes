import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";

export default tseslint.config(
  { ignores: ["dist", "node_modules", "playwright-report", "test-results"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  {
    // The simulation core stays pure and deterministic (docs/roadmap/F4-motor-simulacion.md, F4-T1).
    files: ["src/sim/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["react", "react-dom", "three", "three/*", "@react-three/*", "zustand", "zustand/*"] }],
      "no-restricted-globals": ["error", "Date", "performance"],
      "no-restricted-properties": ["error", { object: "Math", property: "random", message: "Usa src/sim/rng.ts" }],
    },
  }
);
