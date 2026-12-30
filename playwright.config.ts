import { defineConfig, devices } from "@playwright/test";

/**
 * O e2e sobe o próprio servidor Next e simula a API dentro do navegador, então não depende do
 * repositório do back-end nem de rede: é isso que permite rodá-lo no CI.
 *
 * Cada teste roda nos dois idiomas. `locale` é o idioma do navegador, que o app usa na primeira
 * visita; os textos esperados saem dos próprios catálogos (ver e2e/fixtures.ts).
 */
const chrome = devices["Desktop Chrome"];

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "on-first-retry",
  },
  projects: [
    { name: "pt-BR", use: { ...chrome, locale: "pt-BR" } },
    { name: "en", use: { ...chrome, locale: "en-US" } },
  ],
  webServer: {
    command: "npm run build && npm run start -- --port 3100",
    url: "http://127.0.0.1:3100/pt",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
