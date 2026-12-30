import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const TEXT_ATTRIBUTE =
  "JSXAttribute[name.name=/^(aria-(label|description|valuetext|roledescription)|placeholder|title|alt)$/]";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    rules: {
      // Texto fixo no JSX não passa pelo catálogo e aparece em português para todo mundo.
      "react/jsx-no-literals": ["error", { allowedStrings: ["Banco Ágil", "BA", "·", "…", ".", " "] }],
      // A regra acima não olha atributos, e estes também são lidos ou vistos pelo cliente.
      "no-restricted-syntax": [
        "error",
        {
          selector: `${TEXT_ATTRIBUTE} > Literal, ${TEXT_ATTRIBUTE} > JSXExpressionContainer > Literal`,
          message: "Texto para o cliente sai de messages/*.json.",
        },
      ],
      // O texto da conversa vem de fora: nunca vira HTML (ver a CSP em next.config.mjs).
      "react/no-danger": "error",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "playwright-report/**", "test-results/**"]),
]);
