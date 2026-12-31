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

test.describe("uma mensagem que falha", () => {

  test("por excesso de mensagens diz quanto esperar", async ({ page, api, copy }) => {
    await api.refuse("unified/chat", "rate_limited");
    await page.goto("/");
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await field.fill("oi");
    await field.press("Enter");
    await expect(page.getByRole("alert").filter({ hasText: "60 s" })).toBeVisible();
  });
});
