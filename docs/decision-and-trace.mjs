/**
 * Refaz a imagem do README do back-end: a decisão e, ao lado, os passos que levaram a ela.
 *
 *   node docs/decision-and-trace.mjs http://localhost:3000 ../back-end/docs/screenshots
 *
 * Na tela o painel cobre a decisão. Aqui os dois são fotografados inteiros e postos lado a lado, sem
 * mudar nada dentro deles. Em inglês a cliente é americana; em português, brasileira.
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
    viewport: { width: 1280, height: 1400 },
    deviceScaleFactor: 2,
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(`${site.replace(/\/+$/, "")}/${path}?scene=denial`);
  await page
    .getByRole("region", { name: copy.entry.guide.region })
    .getByRole("button", { name: /“.+”/ })
    .click();
  const sheet = page.locator(".paper", {
    has: page.getByText(copy.credit.outcome.denied, { exact: true }),
  });
  await sheet.waitFor();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.activeElement?.blur());
  const decision = await sheet.last().screenshot();

  await page.getByRole("log").locator("button[aria-haspopup=dialog]").last().click();
  const panel = page.getByRole("dialog");
  await panel.waitFor();
  await page.evaluate(() => document.activeElement?.blur());
  const box = await panel.boundingBox();
  // O painel vai até o fim da janela. Abaixo do último link ele está vazio.
  const last = await panel.getByRole("link").last().boundingBox();
  const trace = await page.screenshot({
    clip: { ...box, height: last.y + last.height + MARGIN - box.y },
  });

  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const image = (bytes) => `<img src="data:image/png;base64,${bytes.toString("base64")}" style="zoom:.5">`;
  const pair = await context.newPage();
  await pair.setContent(
    `<div style="display:inline-flex;align-items:start;gap:${MARGIN}px;padding:${MARGIN}px;` +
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
