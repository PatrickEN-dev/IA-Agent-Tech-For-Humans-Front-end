import { defineConfig, devices } from "@playwright/test";

/**
 * O e2e sobe o próprio servidor Next e simula a API dentro do navegador, então não depende do
 * repositório do back-end nem de rede: é isso que permite rodá-lo no CI. Só o teste do proxy fala
 * com uma API pela rede, e ela é de mentira (ver e2e/upstream.mjs).
 *
 * Cada teste roda nos dois idiomas. `locale` é o idioma do navegador, que o app usa na primeira
 * visita; os textos esperados saem dos próprios catálogos (ver e2e/fixtures.ts).
 *
 * No WebKit, que é o motor do Safari e de todo navegador do iPhone, rodam só os testes marcados com
 * @safari, em um idioma: o que ele faz diferente é foco, janela, teclado e altura, e não tradução.
 */
const chrome = devices["Desktop Chrome"];
/** Outra porta permite rodar duas cópias do projeto na mesma máquina. */
const port = Number(process.env.PORT) || 3100;
const origin = `http://127.0.0.1:${port}`;
const upstreamPort = port + 1000;
const upstream = `http://127.0.0.1:${upstreamPort}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Um de cada vez levou seis minutos em uma máquina rápida. A do GitHub tem quatro processadores.
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: origin,
    trace: "on-first-retry",
  },
  projects: [
    { name: "pt-BR", use: { ...chrome, locale: "pt-BR" } },
    { name: "en", use: { ...chrome, locale: "en-US" } },
    { name: "safari", grep: /@safari/, use: { ...devices["Desktop Safari"], locale: "pt-BR" } },
  ],
  webServer: [
    {
      command: "node e2e/upstream.mjs",
      url: upstream,
      env: { PORT: String(upstreamPort) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run build && npm run start -- --port ${port}`,
      url: `${origin}/pt`,
      // Valem mais que um .env.local: o e2e nunca fala com uma API de verdade.
      env: { BACKEND_URL: upstream, PROXY_SECRET: "valor-so-para-os-testes" },
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
