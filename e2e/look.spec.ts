import type { Locator } from "@playwright/test";
import { REVIEW_REQUEST, SCENARIOS } from "../src/lib/scenarios";
import { expect, test } from "./fixtures";

/** O que só se vê olhando: textos um por cima do outro, bordas fora de linha, vãos e molduras. */

const boxOf = async (target: Locator) => (await target.boundingBox())!;

/** Onde o texto começa e acaba, sem a folga do elemento em volta dele. */
const textOf = (target: Locator) =>
  target.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const { left, right, height } = range.getBoundingClientRect();
    return { left, right, height };
  });

test("no fim do roteiro, o rótulo da margem não passa por cima da frase", async ({
  page,
  api,
  copy,
  home,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await api.reply("unified/chat", api.signedIn());
  await page.goto(`${home}?scene=denial`);
  const guide = page.getByRole("region", { name: copy.entry.guide.region });
  for (const step of SCENARIOS.BR.denial.steps) {
    if (step.kind !== "message") continue;
    await guide.getByRole("button", { name: step.text[api.locale] }).click();
  }

  const label = await textOf(guide.getByText(copy.entry.guide.finished, { exact: true }));
  const note = await textOf(guide.getByText(copy.entry.guide.note.end, { exact: true }));
  expect(label.right).toBeLessThan(note.left);
});

test("em uma tela alta, o campo vem logo depois dos roteiros", async ({ page, copy, home }) => {
  await page.setViewportSize({ width: 1024, height: 1366 });
  await page.goto(home);
  await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeEnabled();
  const scenes = await boxOf(page.getByRole("list", { name: copy.entry.scenes }));
  const field = await boxOf(page.getByRole("textbox", { name: copy.composer.label }));
  expect(field.y - (scenes.y + scenes.height)).toBeLessThan(120);
});

test("o nome do cliente cabe inteiro na margem da conversa", async ({ page, api, home }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  const answer = api.signedIn({ user_name: "Fernanda" });
  await api.reply("unified/demo-login", answer);
  await api.reply("unified/chat", answer);
  await page.goto(`${home}?scene=review`);
  await page.getByRole("button", { name: REVIEW_REQUEST.BR.text[api.locale] }).click();

  const inLog = page.getByRole("log").getByText("Fernanda", { exact: true });
  expect((await textOf(inLog)).height).toBeLessThan(30);
  const beside = page.locator("form").locator("..").getByText("Fernanda", { exact: true });
  expect(await beside.evaluate((name) => name.scrollWidth - name.clientWidth)).toBeLessThanOrEqual(0);
});

test("cancelar começa na mesma borda do resto do rodapé", async ({ page, api, copy, home }) => {
  await api.reply(
    "unified/demo-login",
    api.signedIn({ state: "interview_income", expects: "amount", available_actions: ["cancelar"] })
  );
  await page.goto(home);
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  const cancel = page.getByRole("button", { name: copy.chips.cancel.label });
  await expect(cancel).toBeVisible();
  const bar = await boxOf(page.getByRole("progressbar"));
  expect(Math.abs((await textOf(cancel)).left - bar.x)).toBeLessThanOrEqual(1);
});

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
