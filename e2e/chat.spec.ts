import { expect, test } from "./fixtures";

test("o visitante entra em um clique, sem conhecer nenhum CPF", async ({ page, copy }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(page.getByRole("log").getByText(/Maria Helena Santos \(/)).toBeVisible();

  await page.getByRole("button", { name: copy.chips.consultar_limite.label }).first().click();
  // A mesma linha de dados, com o número no formato do idioma.
  const row = page.getByRole("log").locator("dl div").first();
  await expect(row).toContainText(/R\$\s500[.,]00/);
  await expect(page.getByText(copy.chips.consultar_limite.message, { exact: true })).toBeVisible();
});

test("os valores e os botões falam o idioma da tela", async ({ page, api, copy }) => {
  await page.goto("/");
  const patricia = page.getByRole("button", { name: /Patricia Souza Nascimento/ });
  await expect(patricia).toContainText(api.locale === "en" ? "R$ 50,000.00" : "R$ 50.000,00");

  await patricia.click();
  await page.getByRole("button", { name: copy.chips.consultar_limite.label }).first().click();
  // A oferta vem em `pending_offer`: sim e não aparecem sem que ninguém leia a frase.
  await page.getByRole("button", { name: copy.chips.yes.label, exact: true }).click();

  await expect.poll(() => api.callsTo("unified/chat").length).toBe(2);
  const [limit, yes] = api.callsTo("unified/chat").map((call) => call.body);
  expect(limit).toMatchObject({
    session_id: "sessao-de-maria",
    message: copy.chips.consultar_limite.message,
    locale: api.locale,
  });
  expect(yes.message).toBe(copy.chips.yes.message);
  expect(yes.client_message_id).not.toBe(limit.client_message_id);
});

test("o aviso de dados fictícios aparece antes da identificação", async ({ page, api }) => {
  await page.goto("/");
  await expect(page.getByText(api.replies.notice)).toBeVisible();
});

test("no celular, depois de um CPF errado, as outras entradas estão à vista", async ({
  page,
  api,
  copy,
  home,
}) => {
  await api.reply("unified/chat", api.response());
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("123");
  await field.press("Enter");

  const chips = page.getByRole("group", { name: copy.chips.group }).getByRole("button");
  await expect(chips).toHaveCount(5);
  for (const chip of await chips.all()) await expect(chip).toBeInViewport({ ratio: 1 });

  const signInAsMaria = home === "/en" ? /^Sign in as Maria/ : /^Entrar como Maria/;
  await page.getByRole("button", { name: signInAsMaria }).click();
  await expect(page.getByRole("log")).toContainText("Maria Helena Santos (");
});

test.describe("máscaras no campo real", () => {
  for (const [typed, shown] of [
    ["52998224725", "529.982.247-25"],
    ["criar conta", "criar conta"],
    ["52998224725 15/05/1990", "529.982.247-25 15/05/1990"],
  ]) {
    test(`CPF: ${typed}`, async ({ page, copy }) => {
      await page.goto("/");
      const field = page.getByRole("textbox", { name: copy.composer.label });
      await field.pressSequentially(typed);
      await expect(field).toHaveValue(shown);
    });
  }

  for (const [typed, sent] of [
    ["5/3/1990", "05/03/1990"],
    ["15/5/1990", "15/05/1990"],
    ["1990-05-15", "1990-05-15"],
    ["15051990", "15/05/1990"],
    ["5-3-90", "05-03-90"],
  ]) {
    test(`data: ${typed} chega inteira ao servidor`, async ({ page, api, copy }) => {
      await api.reply(
        "unified/init",
        api.response({ state: "collecting_birthdate", expects: "date" })
      );
      await page.goto("/");
      const field = page.getByRole("textbox", { name: copy.composer.label });
      await expect(field).toHaveAttribute("placeholder", copy.composer.placeholder.date);
      await field.pressSequentially(typed);
      await field.press("Enter");
      await expect.poll(() => api.callsTo("unified/chat")[0]?.body.message).toBe(sent);
    });
  }

  test("corrigir um dígito no meio não manda o cursor para o fim", async ({ page, copy }) => {
    await page.goto("/");
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await field.pressSequentially("52998224725");
    await field.evaluate((input: HTMLInputElement) => input.setSelectionRange(5, 5));
    await field.press("Backspace");
    await field.press("7");
    await expect(field).toHaveValue("529.782.247-25");
  });
});

test("um texto colado longo demais não é cortado em silêncio", async ({ page, api, context, copy, home }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(home);
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.click();
  const text = "a".repeat(999) + " 10 mil";
  await page.evaluate((value) => navigator.clipboard.writeText(value), text);
  await page.keyboard.press("ControlOrMeta+V");

  await expect(field).toHaveValue(text);
  await field.press("Enter");
  await expect(page.getByText(home === "/en" ? /1,000 characters/ : /1\.000 caracteres/)).toBeVisible();
  expect(api.callsTo("unified/chat")).toHaveLength(0);
});

test("o chat continua utilizável quando a demonstração está desligada", async ({
  page,
  api,
  copy,
}) => {
  await api.reply("demo/personas", {}, 404);
  await page.goto("/");

  await expect(page.getByRole("log")).toContainText("CPF");
  await expect(page.getByRole("button", { name: /Maria/ })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: copy.composer.label })).toBeEditable();
});

test("no meio da entrevista os serviços do painel não jogam as respostas fora", async ({
  page,
  api,
  copy,
}) => {
  await api.reply(
    "unified/chat",
    api.signedIn({
      state: "interview_debts",
      expects: "yes_no",
      available_actions: ["cancelar", "consultar_limite"],
    })
  );
  await page.goto("/");
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  const panel = page.getByRole("complementary", { name: copy.panel.region });
  const service = panel.getByRole("button", { name: copy.chips.consultar_limite.label });
  await service.click();

  await expect(panel.getByText(copy.panel.services_during_flow)).toBeVisible();
  await expect(service).toBeDisabled();
});
