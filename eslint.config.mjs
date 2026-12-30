import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    rules: {
      // Texto fixo no JSX não passa pelo catálogo e aparece em português para todo mundo.
      "react/jsx-no-literals": ["error", { allowedStrings: ["Banco Ágil", "BA", "·", "…", ".", " "] }],
      // O texto da conversa vem de fora: nunca vira HTML (ver a CSP em next.config.mjs).
      "react/no-danger": "error",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
