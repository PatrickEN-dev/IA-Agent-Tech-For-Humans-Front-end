/**
 * Refaz a imagem do README do back-end: a conversa com um pedido negado e, ao lado, a folha com o motivo.
 *
 *   node docs/decision-and-trace.mjs http://localhost:3000 ../back-end/docs/screenshots
 *
 * Na tela a folha cobre a conversa. Aqui as duas são fotografadas e postas lado a lado, sem mudar nada
 * dentro delas. Em inglês a cliente é americana; em português, brasileira.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const [site, folder] = process.argv.slice(2);
if (!site || !folder) throw new Error("uso: node docs/decision-and-trace.mjs <site> <pasta>");

const MARGIN = 32;

async function photograph(browser, path, locale) {
  const copy = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf-8"));
  const context = await browser.newContext({
    locale,
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(`${site.replace(/\/+$/, "")}/${path}?scene=denial`);
  await page.locator("[data-next-step]").click();
  await page.getByText(copy.credit.outcome.denied, { exact: true }).waitFor();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  const photo = async (locator) => {
    await page.evaluate(() => document.activeElement?.blur());
    return locator.screenshot();
  };
  const decision = await photo(page.locator("[data-chat-window]"));
  await page.getByRole("button", { name: copy.credit.decision.see_why, exact: true }).click();
  const panel = page.getByRole("dialog");
  await panel.waitFor();
  await page.waitForTimeout(400);
  const trace = await photo(panel);

  const background = await page.evaluate(
    () => getComputedStyle(document.querySelector("[data-chat-window]").parentElement).backgroundColor
  );
  const image = (bytes) => `<img src="data:image/png;base64,${bytes.toString("base64")}" style="zoom:.5">`;
  const pair = await context.newPage();
  await pair.setContent(
    `<div style="display:inline-flex;align-items:center;gap:${MARGIN}px;padding:${MARGIN}px;` +
      `background:${background}">${image(decision)}${image(trace)}</div>`
  );
  await pair.locator("div").screenshot({ path: join(resolve(folder), `decision-and-trace-${path}.png`) });
  await context.close();
}

const browser = await chromium.launch();
try {
  await Promise.all([photograph(browser, "en", "en"), photograph(browser, "pt", "pt-BR")]);
} finally {
  await browser.close();
}
