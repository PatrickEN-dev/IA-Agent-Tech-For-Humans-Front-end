import { expect, gate, test } from "./fixtures";

/** Quem usa teclado ou leitor de tela não pode perder o lugar a cada resposta. */

test("com o teclado, escolher uma resposta sugerida leva ao campo, e não ao topo da página", async ({
  page,
  copy,
  home,
}) => {
  await page.goto(home);
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(field).toBeFocused();

  const chip = page
    .getByRole("group", { name: copy.chips.group })
    .getByRole("button", { name: copy.chips.consultar_limite.label });
  await chip.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log")).toContainText(/R\$\s500/);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");
});

test("uma resposta não rouba o foco nem a rolagem de quem está lendo", async ({
  page,
  api,
  copy,
  home,
}) => {
  const history = Array.from({ length: 30 }, (_, index) => ({
    role: index % 2 ? ("assistant" as const) : ("user" as const),
    content: `Mensagem ${index}`,
  }));
  await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
  await api.reply("unified/session", api.snapshot(history));
  const answer = gate();
  await api.on("unified/chat", async (route) => {
    await answer.opened;
    await route.fulfill({ json: api.limit() });
  });
  await page.goto(home);

  const log = page.getByRole("log");
  const end = page.getByRole("button", { name: copy.header.end_service });
  await page.getByRole("button", { name: copy.chips.consultar_limite.label }).first().click();
  await expect(log).toContainText(copy.conversation.typing);
  await end.focus();
  await log.evaluate((element) => element.scrollTo({ top: 0, behavior: "instant" }));
  await expect(page.getByRole("button", { name: copy.conversation.go_to_last })).toBeVisible();

  answer.open();
  await expect(log).toContainText(/R\$\s500/);
  await expect(end).toBeFocused();
  expect(await log.evaluate((element) => element.scrollTop)).toBe(0);
});

test("ir para a última mensagem pelo teclado não perde o foco", async ({ page, api, copy, home }) => {
  const history = Array.from({ length: 30 }, (_, index) => ({
    role: index % 2 ? ("assistant" as const) : ("user" as const),
    content: `Mensagem ${index}`,
  }));
  await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
  await api.reply("unified/session", api.snapshot(history));
  await page.goto(home);
  const log = page.getByRole("log");
  await expect(log).toContainText("Mensagem 29");
  await log.focus();
  await page.keyboard.press("Home");

  const button = page.getByRole("button", { name: copy.conversation.go_to_last });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveCount(0);
  await expect(log).toBeFocused();
});

test("dá para escrever a próxima mensagem enquanto a resposta não chega", async ({
  page,
  api,
  copy,
  home,
}) => {
  const answer = gate();
  await api.on("unified/chat", async (route) => {
    await answer.opened;
    await route.fulfill({ json: api.limit() });
  });
  await page.goto(home);
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("primeira");
  await field.press("Enter");
  await field.pressSequentially("segunda");
  await field.press("Enter");

  await expect(field).toHaveValue("segunda");
  await expect(field).toBeFocused();
  expect(api.callsTo("unified/chat")).toHaveLength(1);
  answer.open();
  await expect(page.getByRole("log")).toContainText(/R\$\s500/);
  await expect(field).toHaveValue("segunda");
});

test("o leitor de tela ouve só a resposta nova", async ({ page, api, copy, home }) => {
  await page.goto(home);
  const announcer = page.getByTestId("announcer");
  // A tela inicial não tem conversa: a pergunta do CPF não está à vista, e também não é lida.
  await expect(announcer).toHaveText("");
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(announcer).toHaveText(api.replies.signedIn);
  await page.getByRole("button", { name: copy.chips.consultar_limite.label }).first().click();
  await expect(announcer).toHaveText(api.replies.limit);
  await expect(page.getByRole("log")).toHaveAttribute("aria-live", "off");
});

test("no fim do atendimento o foco vai para a saída", async ({ page, api, copy, home }) => {
  await api.reply("unified/chat", api.signedIn({ state: "goodbye", message: api.replies.goodbye }));
  await page.goto(home);
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("tchau");
  await field.press("Enter");
  await expect(page.getByRole("heading", { name: copy.end.title })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: copy.end.start_over })).toBeFocused();
});
