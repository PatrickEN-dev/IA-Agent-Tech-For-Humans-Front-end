/**
 * Refaz as imagens do README com o site ligado à API de verdade.
 *
 *   node docs/screenshots.mjs http://localhost:3000 [outra pasta, para só experimentar]
 *
 * As imagens em inglês são de clientes americanos, em dólares, e as em português, de brasileiros. A API
 * precisa conhecer os dois países: sem isso, a espera pelo cliente americano termina em erro.
 *
 * Existe para que as imagens não envelheçam: um print tirado à mão mostra a tela do dia em que foi
 * tirado, e ninguém lembra como repetir. Aqui o roteiro da demonstração é percorrido inteiro, então
 * uma imagem só sai se o caminho que ela ilustra ainda funciona.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const site = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
const output = process.argv[3] ? resolve(process.argv[3]) : fileURLToPath(new URL("./screenshots/", import.meta.url));
mkdirSync(output, { recursive: true });

const catalogue = (locale) =>
  JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf-8"));
const LANGUAGES = [
  {
    path: "en",
    locale: "en-US",
    copy: catalogue("en"),
    reason: "Score of 722, no other open request, and an amount within my authority.",
  },
  {
    path: "pt",
    locale: "pt-BR",
    copy: catalogue("pt-BR"),
    reason: "Score de 720, nenhum outro pedido em aberto e um valor dentro da minha alçada.",
  },
];
const WIDTHS = [
  { width: 1280, height: 800, deviceScaleFactor: 1 },
  { width: 375, height: 812, deviceScaleFactor: 2 },
];

async function photograph(browser, language, size) {
  const { path, locale, copy, reason } = language;
  const { width, height, deviceScaleFactor } = size;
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
    await page.screenshot({ path: join(output, `${name}-${width}-${path}.png`) });
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  // A próxima fala do roteiro, que já está do lado do cliente.
  const sendStep = async () => {
    await page.locator("[data-next-step]").click();
    await settle();
  };

  await page.goto(`${site}/${path}`);
  await settle();
  await shoot("first-screen");

  await page.goto(`${site}/${path}?scene=denial`);
  await sendStep();
  await page.getByText(copy.credit.outcome.denied, { exact: true }).waitFor();
  await shoot("decision");
  await button(copy.credit.decision.see_why).click();
  await page.getByRole("dialog").waitFor();
  await shoot("trace");

  await page.goto(`${site}/${path}?scene=review`);
  await sendStep();
  await button(copy.credit.confirm.confirm).click();
  await page.getByRole("link", { name: copy.credit.decision.decide }).click();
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
