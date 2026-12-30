/**
 * Refaz as imagens do README com o site ligado à API de verdade.
 *
 *   node docs/screenshots.mjs http://localhost:3000
 *
 * Existe para que as imagens não envelheçam: um print tirado à mão mostra a tela do dia em que foi
 * tirado, e ninguém lembra como repetir. Aqui o roteiro da demonstração é percorrido inteiro, então
 * uma imagem só sai se o caminho que ela ilustra ainda funciona.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const site = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
const output = fileURLToPath(new URL("./screenshots/", import.meta.url));

const catalogue = (locale) =>
  JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf-8"));
const LANGUAGES = [
  { path: "en", locale: "en-US", copy: catalogue("en"), reason: "Score of 720, no other open request, and an amount within my authority." },
  { path: "pt", locale: "pt-BR", copy: catalogue("pt-BR"), reason: "Score de 720, nenhum outro pedido em aberto e um valor dentro da minha alçada." },
];
// A decisão pede uma janela mais alta: nela cabem o resultado, o motivo e a linha dos bastidores.
const WIDTHS = [
  { width: 1280, height: 800, decisionHeight: 1070, deviceScaleFactor: 1 },
  { width: 375, height: 812, decisionHeight: 812, deviceScaleFactor: 2 },
];

async function photograph(browser, language, size) {
  const { path, locale, copy, reason } = language;
  const { width, height, decisionHeight, deviceScaleFactor } = size;
  const context = await browser.newContext({
    locale,
    viewport: { width, height },
    deviceScaleFactor,
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const settle = async () => {
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(400);
  };
  const shoot = async (name) => {
    // O anel de foco é de quem está usando o teclado, e não da tela.
    await page.evaluate(() => document.activeElement?.blur());
    await page.screenshot({ path: `${output}${name}-${width}-${path}.png` });
  };
  const guide = page.getByRole("region", { name: copy.entry.guide.region });
  const sendStep = async () => {
    await guide.getByRole("button", { name: /“.+”/ }).click();
    await settle();
  };

  await page.goto(`${site}/${path}`);
  await page.getByRole("button", { name: /Fernanda/ }).first().waitFor({ state: "attached" });
  await settle();
  await shoot("first-screen");

  await page.setViewportSize({ width, height: decisionHeight });
  await page.goto(`${site}/${path}?scene=denial`);
  await guide.waitFor();
  await sendStep();
  // Do resultado para baixo: o que vem antes repete em texto o que o card mostra.
  const outcome = page.getByText(copy.credit.outcome.denied, { exact: true });
  await outcome.evaluate((node) => {
    const log = node.closest("[role=log]");
    log.scrollBy(0, node.getBoundingClientRect().top - log.getBoundingClientRect().top - 50);
  });
  await page.waitForTimeout(200);
  await shoot("decision");

  await page.setViewportSize({ width, height });
  await page.getByRole("log").getByRole("button", { name: copy.trace.prefix }).last().click();
  await page.getByRole("dialog").waitFor();
  await shoot("trace");

  await page.goto(`${site}/${path}?scene=review`);
  await guide.waitFor();
  await sendStep();
  await page.getByRole("button", { name: copy.credit.confirm.confirm, exact: true }).click();
  await guide.getByRole("link", { name: copy.entry.guide.open_review }).click();
  await page.getByRole("textbox", { name: copy.review.decision.reason }).fill(reason);
  await settle();
  await page.evaluate(() => scrollTo(0, 0));
  await shoot("desk");

  await context.close();
}

const browser = await chromium.launch();
try {
  for (const language of LANGUAGES) {
    for (const size of WIDTHS) {
      await photograph(browser, language, size);
      console.log(`${language.path} ${size.width} px`);
    }
  }
} finally {
  await browser.close();
}
