import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";

/** O que só se vê olhando: textos um por cima do outro, bordas fora de linha, vãos e molduras. */

const boxOf = async (target: Locator) => (await target.boundingBox())!;

test("o rodapé que recebe o foco no fim da conversa não ganha uma moldura", async ({
  page,
  api,
  copy,
  home,
}) => {
  await api.reply("unified/chat", api.signedIn({ state: "goodbye", message: api.replies.goodbye }));
  await page.goto(home);
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("tchau");
  await field.press("Enter");
  const end = page.getByRole("group", { name: copy.end.title });
  await expect(end).toBeFocused();
  // Transparente, e não ausente: com as cores do sistema ele ainda aparece.
  await expect(end).toHaveCSS("outline-color", "rgba(0, 0, 0, 0)");
  // Quem segue pelo teclado vê onde está: o botão tem o contorno.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: copy.end.start_over })).toHaveCSS(
    "outline-style",
    "solid"
  );
});

test("a marca não muda de altura na página que não existe", async ({ page, home }) => {
  const mark = page.getByRole("banner").locator("svg").first();
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(`${home}/how-it-works`);
    const usual = await boxOf(mark);
    await page.goto(`${home}/nao-existe`);
    expect(Math.abs((await boxOf(mark)).y - usual.y)).toBeLessThanOrEqual(1);
  }
});
