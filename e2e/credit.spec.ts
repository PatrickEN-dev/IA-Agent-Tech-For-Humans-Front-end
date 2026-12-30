import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import type { ChatResponse, Decision, ProposedAction, Simulation } from "../src/types/api";
import { expect, gate, test, type MockApi } from "./fixtures";

/** Proposta, decisão e simulador. Os números são os que a política devolve para estes clientes. */

const REVIEW = "decisions/BA-2026-7F3K9Q/review";

function proposal(overrides: Partial<ProposedAction> = {}): ProposedAction {
  return {
    id: "acao-1",
    type: "limit_increase",
    current: 3000,
    proposed: 4500,
    expected_outcome: "approved",
    expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    origin: "chat",
    ...overrides,
  };
}

function decision(overrides: Partial<Decision> = {}): Decision {
  return {
    protocol: "BA-2026-7F3K9Q",
    kind: "limit_increase",
    outcome: "denied",
    requested: 15000,
    limit_before: 500,
    limit_after: 500,
    score_before: 315,
    score_after: 315,
    ceiling: 1000,
    review_limit: null,
    policy_version: "2027.1",
    rule_id: "R4-ABOVE-CEILING",
    decided_by: "policy",
    analyst_reason: null,
    origin: "chat",
    created_at: "2026-12-30T14:05:00Z",
    reasons: [{ code: "ABOVE_CEILING", text: "R$ 15.000,00 > R$ 1.000,00" }],
    factors: [],
    counterfactuals: [
      { code: "LOWER_AMOUNT", text: "R$ 1.000,00", reachable: true },
      { code: "SCORE_FOR_APPROVAL", text: "Score 700", reachable: false },
    ],
    can_request_review: true,
    ...overrides,
  };
}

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
  { decision: made, ...status }: Partial<Pick<ChatResponse, "decision" | "proposed_action" | "expects">>
) {
  await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
  const answer = { role: "assistant" as const, content: "Resposta", decision: made };
  await api.reply("unified/session", api.snapshot([answer], status));
  await page.goto(home);
  await expect(page.getByRole("log")).toContainText("Resposta");
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
}

/** Nada passa da borda, nem na página nem dentro da lista de mensagens. */
async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll("[role=log], dialog, dialog > div")].map(
      (box) => box.scrollWidth - box.clientWidth
    )
  );
  expect(Math.max(...overflow)).toBe(0);
}

test.describe("proposta em aberto, no celular", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("aparece, sobrevive à recarga e confirma pelo id, sem mensagem de chat", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await page.goto(home);
    await page.getByRole("button", { name: /Maria/ }).locator("visible=true").first().click();
    await expect(page.getByRole("banner")).toContainText("Maria");

    const proposed_action = proposal();
    const asking = { message: "4500?", proposed_action, expects: "yes_no" as const };
    await api.reply("unified/chat", api.signedIn(asking));
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await field.fill("4500");
    await field.press("Enter");

    const card = page.getByRole("group", { name: copy.credit.kind.limit_increase });
    const confirm = card.getByRole("button", { name: copy.credit.confirm.confirm });
    await expect(card).toContainText(copy.credit.confirm.expected.approved);
    await expect(confirm).toBeInViewport();
    expect((await confirm.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // Um "Sim" nos atalhos seria um segundo caminho para a mesma confirmação.
    await expect(page.getByRole("group", { name: copy.chips.group })).toHaveCount(0);

    await api.reply(
      "unified/session",
      api.snapshot([{ role: "assistant", content: "4500?" }], { proposed_action, expects: "yes_no" })
    );
    await page.reload();
    await expect(confirm).toBeVisible();

    const answer = gate();
    const approved = decision({
      outcome: "approved",
      requested: 4500,
      limit_before: 3000,
      limit_after: 4500,
      ceiling: 5000,
      can_request_review: false,
    });
    await api.on("unified/actions/acao-1", async (route) => {
      await answer.opened;
      await route.fulfill({ json: api.signedIn({ message: "OK", decision: approved }) });
    });
    await confirm.click();
    await expect(confirm).toHaveAttribute("aria-disabled", "true");
    // `force`: o Playwright não clica em um botão desativado, mas um cliente impaciente clica.
    await confirm.click({ force: true });
    answer.open();

    await expect(card).toContainText(copy.credit.confirm.ending.confirmed);
    await expect(confirm).toHaveCount(0);
    // O botão focado saiu da tela: o foco não pode voltar para o topo da página.
    await expect(page.locator("body")).not.toBeFocused();
    await expect(page.getByRole("article")).toContainText(copy.credit.outcome.approved);
    expect(api.callsTo("unified/actions/acao-1").map((call) => call.body)).toEqual([
      { session_id: "sessao-de-maria", decision: "confirm", locale: api.locale },
    ]);
    expect(api.callsTo("unified/chat")).toHaveLength(1);
  });

  test("vence na tela parada, e a conversa continua", async ({ page, api, copy, home }) => {
    await page.clock.install();
    await resume(page, api, home, { proposed_action: proposal() });
    const card = page.getByRole("group", { name: copy.credit.kind.limit_increase });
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
  const card = page.getByRole("group", { name: copy.credit.kind.limit_increase });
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

test("trocar o idioma da tela traz a decisão inteira para ele", async ({ page, api, home }) => {
  const other = home === "/pt" ? "EN" : "PT";
  const reasons = [{ code: "ABOVE_CEILING", text: `Motivo em ${other}` }];
  await resume(page, api, home, { decision: decision() });
  await api.reply("decisions/BA-2026-7F3K9Q", decision({ reasons }));
  const receipt = page.getByRole("article");
  await expect(receipt).not.toContainText(reasons[0].text);
  expect(api.callsTo("decisions/BA-2026-7F3K9Q")).toEqual([]);

  await page.getByRole("banner").getByRole("link", { name: new RegExp(other) }).click();
  await expect(receipt).toContainText(reasons[0].text);
  const [call] = api.callsTo("decisions/BA-2026-7F3K9Q");
  expect(call.headers["accept-language"]).toBe(other === "EN" ? "en" : "pt-BR");
  expect(call.headers["x-session-id"]).toBe("sessao-de-maria");
});

test("depois da despedida o comprovante fica, sem botões que só dariam erro", async ({
  page,
  api,
  copy,
  home,
}) => {
  await resume(page, api, home, { decision: decision() });
  await expect(page.getByRole("button", { name: copy.credit.simulator.open })).toBeVisible();
  const bye = { state: "goodbye", authenticated: false, message: api.replies.goodbye } as const;
  await api.reply("unified/chat", api.signedIn(bye));
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("tchau");
  await field.press("Enter");
  await expect(page.getByRole("log")).toContainText(api.replies.goodbye.slice(0, 20));
  await expect(page.getByRole("article")).toBeVisible();
  await expect(page.getByRole("button", { name: copy.credit.simulator.open })).toHaveCount(0);
  await expect(page.getByRole("button", { name: copy.credit.review.open })).toHaveCount(0);
});

for (const [width, height] of [[320, 568], [375, 812], [768, 1024], [1280, 800]]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`cards em ${width} px, ${colorScheme}`, () => {
      test.use({ viewport: { width, height }, colorScheme });

      test("proposta, comprovante e simulador cabem e passam no axe", async ({
        page,
        api,
        copy,
        home,
      }) => {
        await api.reply("credit/simulate", SIMULATION);
        const proposed_action = proposal({ origin: "external_agent" });
        await resume(page, api, home, { proposed_action, decision: decision() });
        await expectNoSidewaysScroll(page);
        await expectAccessible(page);

        await page.getByRole("button", { name: copy.credit.review.open }).click();
        await expectAccessible(page);

        await page.getByRole("button", { name: copy.credit.simulator.open }).click();
        await page.getByRole("checkbox", { name: copy.credit.simulator.with_interview }).check();
        await expect(page.getByText(copy.credit.simulator.outcome.denied)).toBeInViewport();
        // O maior valor aceito cabe inteiro no campo.
        const amount = page.getByRole("textbox", { name: copy.credit.simulator.amount });
        await amount.fill("1000000");
        await amount.blur();
        expect(await amount.evaluate((field) => field.scrollWidth - field.clientWidth)).toBe(0);
        await expectNoSidewaysScroll(page);
        await expectAccessible(page);
      });
    });
  }
}

test("pedir revisão humana troca o resultado no próprio comprovante", async ({
  page,
  api,
  copy,
  home,
}) => {
  await resume(page, api, home, { decision: decision() });
  await api.reply(REVIEW, decision({ outcome: "pending_review", can_request_review: false }));

  await page.getByRole("button", { name: copy.credit.review.open }).click();
  await page.getByRole("textbox", { name: copy.credit.review.reason }).fill("Mudei de emprego");
  await page.getByRole("button", { name: copy.credit.review.send }).click();

  const receipt = page.getByRole("article");
  await expect(receipt).toContainText(copy.credit.outcome.pending_review);
  await expect(page.getByText(copy.credit.review.sent)).toBeFocused();
  await expect(receipt.getByRole("button", { name: copy.credit.review.open })).toHaveCount(0);
  const [call] = api.callsTo(REVIEW);
  expect(call.body).toEqual({ reason: "Mudei de emprego" });
  expect(call.headers["x-session-id"]).toBe("sessao-de-maria");
});

test.describe("simulador", () => {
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

    const open = page.getByRole("button", { name: copy.credit.simulator.open });
    await open.focus();
    await page.keyboard.press("Enter");
    const sheet = page.getByRole("dialog", { name: copy.credit.simulator.title });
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
    await page.getByRole("button", { name: copy.credit.simulator.open }).click();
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
    await api.reply("credit/simulate", { detail: "Not Found" }, 404);
    await resume(page, api, home, { decision: decision() });
    await page.getByRole("button", { name: copy.credit.simulator.open }).click();
    const alert = page.getByRole("dialog").getByRole("alert");
    await expect(alert).toContainText(copy.credit.simulator.failure.unexpected);
    await page.getByRole("button", { name: copy.credit.simulator.close }).click();
    await expect(page.getByRole("article")).toBeVisible();
  });
});
