import { expect, gate, test } from "./fixtures";

/**
 * O que o cliente vê quando algo dá errado, e quando o atendimento termina.
 *
 * O relógio é controlado pelo teste: o aviso de demora e as novas tentativas dependem de
 * segundos de espera, que aqui são adiantados em vez de cumpridos.
 */

test("avisa que o servidor está iniciando quando uma conversa demora a ser retomada", async ({
  page,
  api,
  copy,
}) => {
  const server = gate();
  await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
  await api.on("unified/session", async (route) => {
    await server.opened;
    const content = api.replies.limit;
    await route.fulfill({ json: api.snapshot([{ role: "assistant", content }]) });
  });

  await page.clock.install();
  await page.goto("/");
  const log = page.getByRole("log");
  await expect(log.getByText(copy.conversation.connecting)).toBeVisible();
  await expect.poll(() => api.callsTo("unified/session").length).toBe(1);
  await expect(log.getByText(copy.conversation.waking_up)).toHaveCount(0);

  await page.clock.fastForward(4_000);
  await expect(log.getByText(copy.conversation.waking_up)).toBeVisible();

  server.open();
  await expect(log).toContainText(/R\$\s500/);
  await expect(log.getByText(copy.conversation.waking_up)).toHaveCount(0);
});

test("depois de três falhas mostra o erro, e tentar de novo recupera o chat", async ({
  page,
  api,
  copy,
}) => {
  let online = false;
  await api.on("unified/init", (route) =>
    online ? route.fulfill({ json: api.response() }) : route.fulfill({ status: 500, json: {} })
  );

  await page.clock.install();
  await page.goto("/");
  await expect.poll(() => api.callsTo("unified/init").length).toBe(1);

  // As esperas entre tentativas crescem (1,5 s e 3 s).
  await expect(async () => {
    await page.clock.fastForward(3_000);
    expect(api.callsTo("unified/init")).toHaveLength(3);
  }).toPass();

  const alert = page.getByRole("alert").filter({ hasText: copy.errors.init });
  await expect(alert).toContainText(copy.errors.unavailable);
  await expect(page.getByRole("banner")).toContainText(copy.connection.offline);

  online = true;
  await page.getByRole("button", { name: copy.conversation.try_again }).click();
  await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeEnabled();
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole("banner")).toContainText(copy.connection.online);
});

test.describe("uma mensagem que falha", () => {
  // O FastAPI devolve `detail` como lista nos 422; a Vercel e o Render devolvem HTML.
  const cases = [
    { status: 422, body: '{"detail":[{"msg":"x"}]}', reason: "not_understood", title: "not_sent" },
    { status: 413, body: "", reason: "too_long", title: "not_sent" },
    // Daqui para baixo o pedido pode ter sido atendido: a tela não afirma que não foi enviado.
    { status: 504, body: "<html>Timeout</html>", reason: "starting", title: "no_answer" },
    { status: 500, body: '{"detail":"x"}', reason: "unavailable", title: "no_answer" },
    { status: 200, body: "<html>Waking up</html>", reason: "unexpected", title: "no_answer" },
    // Ler este corpo falhava dentro do tratamento da falha, e o chat ficava em "Digitando" para sempre.
    { status: 500, body: '{"detail":null}', reason: "unavailable", title: "no_answer" },
  ] as const;

  for (const { status, body, reason, title } of cases) {
    test(`com ${status} ${body.slice(0, 15)} pode ser reenviada com o mesmo id`, async ({ page, api, copy }) => {
      let failing = true;
      await api.on("unified/chat", (route) =>
        failing
          ? route.fulfill({ status, body, contentType: "text/html" })
          : route.fulfill({ json: api.limit() })
      );
      await page.goto("/");
      const field = page.getByRole("textbox", { name: copy.composer.label });
      await field.fill("quero 10 mil");
      await field.press("Enter");

      const alert = page.getByRole("alert").filter({ hasText: copy.conversation[title] });
      await expect(alert).toContainText(copy.errors[reason]);

      failing = false;
      await page.getByRole("button", { name: copy.conversation.try_again }).click();
      await expect(page.getByRole("log")).toContainText(/R\$\s500[.,]00/);
      await expect(alert).toHaveCount(0);
      await expect(page.getByText("quero 10 mil", { exact: true })).toHaveCount(1);

      const [first, second] = api.callsTo("unified/chat").map((call) => call.body);
      expect(second.client_message_id).toBe(first.client_message_id);
    });
  }

  test("por excesso de mensagens diz quanto esperar", async ({ page, api, copy }) => {
    await api.refuse("unified/chat", "rate_limited");
    await page.goto("/");
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await field.fill("oi");
    await field.press("Enter");
    await expect(page.getByRole("alert").filter({ hasText: "60 s" })).toBeVisible();
  });
});

test("encerrar com uma resposta a caminho não traz o cliente anterior de volta", async ({
  page,
  api,
  copy,
}) => {
  const late = gate();
  await page.goto("/");
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(page.getByRole("banner")).toContainText("Maria");

  await api.on("unified/chat", async (route) => {
    await late.opened;
    await route.fulfill({ json: api.limit() }).catch(() => {});
  });
  await api.reply("unified/init", api.response({ session_id: "sessao-nova" }));
  await page.getByRole("button", { name: copy.chips.consultar_limite.label }).first().click();
  await page.getByRole("button", { name: copy.header.end_service }).click();

  await expect(page.getByRole("heading", { name: copy.entry.title })).toBeVisible();
  late.open();
  // Dá tempo de a resposta atrasada chegar, se alguém ainda a estivesse ouvindo.
  await page.waitForTimeout(300);

  await expect(page.getByRole("banner")).not.toContainText("Maria");
  await expect(page.getByRole("log")).toHaveCount(0);
  // Só o país escolhido na tela continua, que não diz nada de quem saiu.
  expect(await page.evaluate(() => ({ ...sessionStorage }))).toEqual({ chat_country: "BR" });
  // O servidor também fica sabendo que a sessão acabou.
  const farewell = api.callsTo("unified/chat").at(-1)!.body;
  expect(farewell).toMatchObject({
    session_id: "sessao-de-maria",
    message: copy.chips.goodbye.message,
  });
});

test("a despedida leva à tela de encerramento, e o próximo começa limpo", async ({
  page,
  api,
  copy,
}) => {
  await api.reply(
    "unified/chat",
    api.signedIn({ message: api.replies.goodbye, state: "goodbye", available_actions: [] })
  );
  await page.goto("/");
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(page.getByRole("banner")).toContainText("Maria");

  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("tchau");
  await field.press("Enter");
  await expect(page.getByRole("heading", { name: copy.end.title })).toBeVisible();
  await expect(field).toHaveCount(0);

  await page.getByRole("button", { name: copy.end.start_over }).click();
  await expect(page.getByRole("heading", { name: copy.entry.title })).toBeVisible();
  await expect(page.getByText(api.replies.goodbye)).toHaveCount(0);
});

test("quem foi bloqueado consegue criar uma conta, em uma sessão nova", async ({
  page,
  api,
  copy,
}) => {
  await api.reply(
    "unified/chat",
    api.response({ message: "locked", state: "goodbye", expects: null })
  );
  await page.goto("/");
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("123");
  await field.press("Enter");
  await expect(page.getByRole("heading", { name: copy.end.title })).toBeVisible();

  await api.reply("unified/init", api.response({ session_id: "sessao-nova" }));
  await api.reply("unified/chat", api.response({ state: "signup_name", expects: "name" }));
  const create = page.getByRole("button", { name: copy.persona.create_account });
  await expect(create).toHaveCount(1);
  await create.click();

  await expect(page.getByPlaceholder(copy.composer.placeholder.name)).toBeVisible();
  expect(api.callsTo("unified/chat").at(-1)!.body).toMatchObject({
    session_id: "sessao-nova",
    message: copy.chips.create_account.message,
  });
});
