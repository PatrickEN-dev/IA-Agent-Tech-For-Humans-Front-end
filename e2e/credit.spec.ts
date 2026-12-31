import type { Page } from "@playwright/test";
import { decision, proposal } from "../src/test/builders";
import type { ChatResponse, Simulation } from "../src/types/api";
import { expect, gate, SAFARI, test, type MockApi } from "./fixtures";

const SIMULATION: Simulation = {
  score_now: 315,
  score_after: 315,
  ceiling_now: 1000,
  ceiling_after: 1000,
  review_limit: null,
  outcome: "denied",
  factors: [],
  next_band: { score: 400, limit: 3000, points_missing: 85 },
  best_case: { score: 549, ceiling: 5000 },
  counterfactuals: [{ code: "SCORE_FOR_APPROVAL", text: "Score 700", reachable: false }],
};

/** Abre a página em uma conversa já em andamento, cuja última resposta traz estes campos. */
async function resume(
  page: Page,
  api: MockApi,
  home: string,
  {
    decision: made,
    ...status
  }: Partial<Pick<ChatResponse, "decision" | "proposed_action" | "expects" | "country" | "currency">>
) {
  await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
  const answer = { role: "assistant" as const, content: "Resposta", decision: made };
  await api.reply("unified/session", api.snapshot([answer], status));
  await page.goto(home);
  await expect(page.getByRole("log")).toContainText("Resposta");
}

test.describe("proposta em aberto, no celular", SAFARI, () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("vence na tela parada, e a conversa continua", async ({ page, api, copy, home }) => {
    await page.clock.install();
    await resume(page, api, home, { proposed_action: proposal() });
    const card = page.getByRole("group", { name: copy.credit.confirm.title.limit_increase });
    await expect(card.getByRole("button")).toHaveCount(2);

    await page.clock.fastForward("11:00");
    await expect(card).toContainText(copy.credit.confirm.ending.expired);
    await expect(card.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: copy.composer.label })).toBeEditable();
  });
});

test("sem resposta do servidor, a proposta continua e repetir usa o mesmo id", async ({
  page,
  api,
  copy,
  home,
}) => {
  const proposed_action = proposal();
  await resume(page, api, home, { proposed_action });
  await api.reply("unified/actions/acao-1", { detail: "" }, 503);
  const card = page.getByRole("group", { name: copy.credit.confirm.title.limit_increase });
  const confirm = card.getByRole("button", { name: copy.credit.confirm.confirm });
  await confirm.click();
  await expect(card).toContainText(copy.credit.confirm.unanswered);

  const approved = decision({ outcome: "approved", requested: 4500, limit_after: 4500 });
  await api.reply("unified/actions/acao-1", api.signedIn({ message: "OK", decision: approved }));
  await confirm.click();
  await expect(card).toContainText(copy.credit.confirm.ending.confirmed);
  const sent = api.callsTo("unified/actions/acao-1").map(({ body }) => body.decision);
  expect(sent).toEqual(["confirm", "confirm"]);
});

test("um erro depois do clique não vira promessa de que nada mudou", async ({ page, api, copy, home }) => {
  await resume(page, api, home, { proposed_action: proposal() });
  const card = page.getByRole("group", { name: copy.credit.confirm.title.limit_increase });
  const confirm = card.getByRole("button", { name: copy.credit.confirm.confirm });
  const answers = [
    { status: 500, body: '{"detail":{"code":"internal_error","message":"Falhou."}}' },
    { status: 200, body: "<html>" },
  ];
  for (const answer of answers) {
    await api.on("unified/actions/acao-1", (route) => route.fulfill(answer));
    await confirm.click();
    await expect(page.getByRole("alert").filter({ hasText: copy.conversation.no_answer })).toBeVisible();
    await expect(card).toContainText(copy.credit.confirm.unanswered);
    await expect(card).not.toContainText(copy.credit.confirm.nothing_yet);
  }
});

test.describe("simulador", SAFARI, () => {
  test("pelo teclado: muda o valor, mostra o último resultado e devolve o foco", async ({
    page,
    api,
    copy,
    home,
  }) => {
    const first = gate();
    await api.on("credit/simulate", async (route) => {
      const { requested_limit } = route.request().postDataJSON();
      if (requested_limit !== 15000) return route.fulfill({ json: { ...SIMULATION, outcome: "approved" } });
      // A primeira pergunta demora: a resposta dela não pode cobrir a da segunda.
      await first.opened;
      await route.fulfill({ json: SIMULATION }).catch(() => {});
    });
    await resume(page, api, home, { decision: decision() });

    const open = page.getByRole("button", { name: copy.credit.decision.see_why });
    await open.focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: copy.credit.decision.why });
    await expect(sheet).toContainText(copy.credit.simulator.note);
    await expect.poll(() => api.callsTo("credit/simulate").length).toBe(1);

    await sheet.getByRole("slider").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(sheet).toContainText(copy.credit.simulator.outcome.approved);
    first.open();
    await expect(sheet).toContainText(copy.credit.simulator.outcome.approved);
    expect(api.callsTo("credit/simulate").at(-1)!.body).toEqual({ requested_limit: 14900 });

    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(open).toBeFocused();
    // Simular não conversa nem confirma nada.
    const written = api.calls.filter(({ path }) => /chat|actions|review/.test(path));
    expect(written).toEqual([]);
  });

  test("soltar a régua fora da folha não a fecha; clicar no fundo, sim", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await api.reply("credit/simulate", SIMULATION);
    await resume(page, api, home, { decision: decision() });
    await page.getByRole("button", { name: copy.credit.decision.see_why }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toContainText(copy.credit.simulator.outcome.denied);

    const box = (await sheet.getByRole("slider").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(5, box.y + 40, { steps: 4 });
    await page.mouse.up();
    await expect(sheet).toBeVisible();

    await page.mouse.click(5, 5);
    await expect(sheet).toHaveCount(0);
  });

  test("um back-end sem simulador responde 404, e a tela diz isso", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await api.notOffered("credit/simulate");
    await resume(page, api, home, { decision: decision() });
    await page.getByRole("button", { name: copy.credit.decision.see_why }).click();
    const alert = page.getByRole("dialog").getByRole("alert");
    await expect(alert).toContainText(copy.credit.simulator.failure.unexpected);
    await page.getByRole("button", { name: copy.sheet.close }).click();
    await expect(page.getByRole("article")).toBeVisible();
  });
});
