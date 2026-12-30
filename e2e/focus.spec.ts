import type { Locator } from "@playwright/test";
import { expect, gate, SAFARI, test } from "./fixtures";

/** Quem usa teclado ou leitor de tela não pode perder o lugar a cada resposta. */

test("com o teclado, escolher uma resposta sugerida leva ao campo, e não ao topo da página", SAFARI, async ({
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

test("encerrar pelo teclado leva ao começo da tela inicial, e o campo esquece o que estava escrito", SAFARI, async ({
  page,
  copy,
  home,
}) => {
  await page.goto(home);
  // Na primeira visita ninguém perdeu o foco, e a tela não o puxa.
  await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await expect(field).toBeFocused();
  await field.fill("minha renda é 4 mil");

  await page.getByRole("button", { name: copy.header.end_service }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: copy.entry.title })).toBeFocused();
  await expect(field).toHaveValue("");
});

test("uma entrada recusada deixa o foco no cliente escolhido", SAFARI, async ({ page, api, home }) => {
  await api.refuse("unified/demo-login", "rate_limited");
  await page.goto(home);
  const maria = page.getByRole("button", { name: /Maria Helena Santos/ });
  await maria.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "60 s" })).toBeVisible();
  await expect(maria).toBeFocused();
});

test("o segundo clique de um clique duplo não vale para o que apareceu no lugar", SAFARI, async ({
  page,
  api,
  copy,
  home,
}) => {
  await api.reply(
    "unified/chat",
    api.signedIn({
      message: "E agora?",
      state: "interview_debts",
      expects: "yes_no",
      available_actions: ["cancelar"],
    })
  );
  /** Os dois cliques no mesmo ponto, com tempo de a resposta chegar entre eles. */
  const clickTwice = async (button: Locator, answered: () => Promise<unknown>) => {
    const { x, y, width, height } = (await button.boundingBox())!;
    await page.mouse.move(x + width / 2, y + height / 2);
    for (const clickCount of [1, 2]) {
      await page.mouse.down({ clickCount });
      await page.mouse.up({ clickCount });
      await answered();
    }
  };

  await page.goto(home);
  // No lugar deste cliente entram os serviços do painel lateral.
  await clickTwice(page.getByRole("button", { name: /Camila Oliveira/ }), () =>
    expect(page.getByRole("banner")).toContainText("Maria")
  );
  await page.waitForTimeout(200);
  expect(api.callsTo("unified/chat")).toHaveLength(0);

  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("quero atualizar meu perfil");
  await field.press("Enter");
  const no = page.getByRole("button", { name: copy.chips.no.label, exact: true });
  await clickTwice(no, () => expect(page.getByRole("log").getByText("E agora?")).toHaveCount(2));
  await page.waitForTimeout(200);
  expect(api.callsTo("unified/chat")).toHaveLength(2);
});

test("uma resposta não rouba o foco nem a rolagem de quem está lendo", SAFARI, async ({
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

test("ir para a última mensagem pelo teclado não perde o foco", SAFARI, async ({ page, api, copy, home }) => {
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

test("dá para escrever a próxima mensagem enquanto a resposta não chega", SAFARI, async ({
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

test("o leitor de tela ouve só a resposta nova", SAFARI, async ({ page, api, copy, home }) => {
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

test("no fim do atendimento o foco vai para a saída", SAFARI, async ({ page, api, copy, home }) => {
  await api.reply("unified/chat", api.signedIn({ state: "goodbye", message: api.replies.goodbye }));
  await page.goto(home);
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("tchau");
  await field.press("Enter");
  await expect(page.getByRole("heading", { name: copy.end.title })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: copy.end.start_over })).toBeFocused();
});
