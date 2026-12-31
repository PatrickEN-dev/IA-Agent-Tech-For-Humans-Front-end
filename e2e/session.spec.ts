import { decision, proposal, turnTrace } from "../src/test/builders";
import type { ChatResponse, SnapshotMessage } from "../src/types/api";
import { expect, SAFARI, test } from "./fixtures";

/** Recarregar a página ou trocar de idioma não pode custar a conversa. */

test("recarregar mantém a conversa, a oferta e os horários", SAFARI, async ({ page, api, copy, home }) => {
  await page.goto(home);
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await page.getByRole("button", { name: copy.chips.consultar_limite.label }).first().click();
  const yes = page.getByRole("button", { name: copy.chips.yes.label, exact: true });
  await expect(yes).toBeVisible();

  await api.reply(
    "unified/session",
    api.snapshot(
      [
        { role: "user", content: "meu limite?", created_at: "2026-12-30T12:07:00Z" },
        { role: "assistant", content: api.replies.limit, created_at: "2026-12-30T12:07:01Z" },
      ],
      { expects: "yes_no", pending_offer: { intent: "request_increase" } }
    )
  );
  await page.reload();

  await expect(yes).toBeVisible();
  await expect(page.getByRole("log").locator("time").first()).toHaveAttribute(
    "datetime",
    "2026-12-30T12:07:00.000Z"
  );
  const resume = api.callsTo("unified/session").at(-1)!;
  expect(resume.headers["x-session-id"]).toBe("sessao-de-maria");
  expect(resume.headers["accept-language"]).toBe(api.locale);
  expect(api.callsTo("unified/init")).toHaveLength(1);
});

test("depois de confirmar, a conversa recarregada é a mesma que estava na tela", SAFARI, async ({
  page,
  api,
  copy,
  home,
}) => {
  /** Uma resposta como a API a manda na hora, e a cópia dela que a sessão guarda. */
  const kept: SnapshotMessage[] = [{ id: "m0", role: "assistant", content: api.replies.welcome }];
  const answer = (id: string, overrides: Partial<ChatResponse> = {}) => {
    const sent = api.signedIn({ message_id: id, trace: turnTrace(), ...overrides });
    const { message: content, decision: decided, insight, trace } = sent;
    kept.push({ id, role: "assistant", content, decision: decided, insight, trace });
    return sent;
  };
  const urgent = { code: "urgent_security", message: "!", action: null };
  const tip = { code: "ROOM_TO_GROW", message: "Cabe mais no seu score.", action: null };
  await api.reply("unified/demo-login", answer("m1", { trace: turnTrace({ decided_by: "persona" }) }));
  await page.goto(home);
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(page.getByRole("banner")).toContainText("Maria");

  const field = page.getByRole("textbox", { name: copy.composer.label });
  const say = async (text: string, response: ChatResponse) => {
    await api.reply("unified/chat", response);
    kept.splice(-1, 0, { id: `u-${text}`, role: "user", content: text });
    await field.fill(text);
    await field.press("Enter");
    await expect(page.locator(`[data-message-id="${response.message_id}"]`)).toBeVisible();
  };
  await say("900", answer("m2", { message: "?", proposed_action: proposal(), expects: "yes_no" }));
  const approved = decision({ outcome: "approved", requested: 4500, limit_after: 4500 });
  await api.reply("unified/actions/acao-1", answer("m3", { message: "Feito", decision: approved, insight: tip }));
  await page.getByRole("button", { name: copy.credit.confirm.confirm }).click();
  await expect(page.locator('[data-message-id="m3"]')).toBeVisible();
  await say("roubaram", answer("m4", { message: "Ligue para o seu banco.", insight: urgent }));

  const messages = page.getByRole("log").locator("[data-message-id]");
  const texts = () => messages.evaluateAll((all) => all.map((each) => (each as HTMLElement).innerText));
  const before = await texts();
  expect(before).toHaveLength(7);
  expect(before[2]).toContain(copy.credit.confirm.ending.confirmed);
  expect(before[3]).toBe(copy.credit.confirm.confirm);
  expect(before[4]).toContain(tip.message);

  await api.reply("unified/session", api.snapshot(kept));
  await page.reload();
  await expect(page.locator('[data-message-id="m4"]')).toBeVisible();
  expect(await texts()).toEqual(before);

  const stored = await page.evaluate(() => Object.keys({ ...sessionStorage, ...localStorage }).sort());
  expect(stored).toEqual(["chat_clicks", "chat_country", "chat_session_id"]);
});

test("uma falha passageira na recarga não descarta a sessão", async ({ page, api, home }) => {
  await page.goto(home);
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(page.getByRole("banner")).toContainText("Maria");

  let attempts = 0;
  const saved = api.snapshot([{ role: "assistant", content: api.replies.signedIn }]);
  await api.on("unified/session", (route) =>
    ++attempts === 1 ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: saved })
  );
  await page.reload();

  await expect(page.getByRole("banner")).toContainText("Maria");
  expect(api.callsTo("unified/init")).toHaveLength(1);
});

test("uma sessão que nunca mais abre não prende ninguém", async ({ page, api, copy, home }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("chat_session_id")) {
      sessionStorage.setItem("chat_session_id", "sessao-quebrada");
    }
  });
  await api.reply("unified/session", { detail: "x" }, 500);
  await page.clock.install();
  await page.goto(home);
  const startOver = page.getByRole("button", { name: copy.end.start_over });
  await expect(async () => {
    await page.clock.fastForward(3_000);
    await expect(startOver).toBeVisible({ timeout: 250 });
  }).toPass();
  await expect(page.getByRole("button", { name: copy.conversation.try_again })).toBeVisible();
  expect(api.callsTo("unified/init")).toHaveLength(0);

  await startOver.click();
  await expect(page.getByRole("heading", { name: copy.entry.title })).toBeVisible();
  await expect.poll(() => api.callsTo("unified/init").length).toBe(1);
  expect(await page.evaluate(() => sessionStorage.getItem("chat_session_id"))).toBeNull();
});

test("uma conversa retomada sem mensagens ainda tem onde escrever", async ({ page, api, copy, home }) => {
  await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
  await api.reply("unified/session", api.snapshot([]));
  await page.goto(home);
  await expect(page.getByRole("textbox", { name: copy.composer.label })).toBeEditable();
});

test("só o id da sessão e o país ficam no navegador, nunca o token", async ({ page, api, home }) => {
  await api.reply("unified/demo-login", { ...api.signedIn(), token: "jwt-secreto" });
  await page.goto(home);
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(page.getByRole("banner")).toContainText("Maria");

  const stored = await page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }]));
  expect(JSON.parse(stored)).toEqual([
    { chat_session_id: "sessao-de-maria", chat_country: "BR" },
    {},
  ]);
  expect(api.calls.every((call) => !call.headers.authorization)).toBe(true);
});

test("uma sessão expirada adota o id novo que o servidor mandou", async ({ page, api, copy, home }) => {
  await page.goto(home);
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await api.reply("unified/chat", api.response({ session_id: "sessao-nova", message: "expired" }));
  await field.fill("oi");
  await field.press("Enter");
  await expect(page.getByRole("log")).toContainText("expired");
  await field.fill("oi de novo");
  await field.press("Enter");

  await expect.poll(() => api.callsTo("unified/chat").length).toBe(2);
  expect(api.callsTo("unified/chat")[1].body.session_id).toBe("sessao-nova");
});

test("uma ação proposta é confirmada pelo id dela, mesmo depois de recarregar", async ({
  page,
  api,
  copy,
  home,
}) => {
  const proposed_action = proposal();
  await page.goto(home);
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(page.getByRole("banner")).toContainText("Maria");
  await api.reply(
    "unified/session",
    api.snapshot([{ role: "assistant", content: "?" }], { proposed_action, expects: "yes_no" })
  );
  await api.reply("unified/actions/acao-1", api.signedIn());
  await page.reload();

  await page.getByRole("button", { name: copy.credit.confirm.confirm }).click();
  await expect(page.getByRole("log")).toContainText("Maria Helena Santos (");
  expect(api.callsTo("unified/actions/acao-1").map((call) => call.body)).toEqual([
    { session_id: "sessao-de-maria", decision: "confirm", locale: api.locale, country: "BR" },
  ]);
  expect(api.callsTo("unified/chat")).toHaveLength(0);
});
