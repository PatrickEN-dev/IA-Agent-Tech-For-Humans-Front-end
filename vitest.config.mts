import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // e2e/ e do Playwright; o Vitest nao deve tentar coletar aqueles arquivos.
    exclude: ["e2e/**", "node_modules/**"],
    // O next-intl importa "next/navigation" sem a extensão, que o Node puro não resolve.
    server: { deps: { inline: ["next-intl"] } },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
