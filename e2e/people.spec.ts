import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { Fernanda } from "./people.data";

/** No chat, tudo em que outra parte age: o analista, um agente de fora, o dono dos dados. */

async function expectAccessible(page: Page) {
  // Sem as animações: no meio de uma entrada o texto ainda está claro, e o contraste sai errado.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
}

test.describe("enquanto um pedido espera", () => {
  test("a decisão chega sozinha, sem tirar o foco nem a rolagem de quem lê", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    const fernanda = new Fernanda(api);
    await fernanda.resume(page);
    await page.clock.install();
    await page.goto(home);
    const log = page.getByRole("log");
    await expect(page.getByRole("link", { name: copy.review.handoff.action })).toBeVisible();

    const end = page.getByRole("button", { name: copy.header.end_service });
    await end.focus();
    await log.evaluate((element) => element.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.getByRole("button", { name: copy.conversation.go_to_last })).toBeVisible();

    await api.reply("unified/session", fernanda.history([fernanda.approvedMessage("Tudo certo.")]));
    await page.clock.runFor(5_100);
    await expect(log).toContainText(fernanda.text.approved);
    await expect(page.getByTestId("announcer")).toHaveText(fernanda.text.approved);
    await expect(end).toBeFocused();
    expect(await log.evaluate((element) => element.scrollTop)).toBe(0);

    // Decidido o pedido, as perguntas param.
    const asked = api.callsTo("unified/session").length;
    await page.clock.runFor(30_000);
    expect(api.callsTo("unified/session")).toHaveLength(asked);
  });

  test("ao recarregar, o convite para decidir já está à vista", async ({ page, api, copy, home }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await new Fernanda(api).resume(page);
    await page.goto(home);
    await expect(page.getByRole("link", { name: copy.review.handoff.action })).toBeInViewport({
      ratio: 1,
    });
  });

  test("fora da demonstração não há mesa, e ninguém é convidado a decidir", async ({
    page,
    api,
    copy,
    home,
  }) => {
    const fernanda = new Fernanda(api);
    await fernanda.resume(page);
    await api.reply("unified/session", fernanda.history([], { account: null }));
    await api.reply("demo/personas", { detail: "Not found" }, 404);
    await page.goto(home);
    await expect(page.getByRole("log")).toContainText(fernanda.text.asked);
    await expect(page.getByRole("link", { name: copy.review.handoff.action })).toHaveCount(0);
  });

  test("sem pedido em aberto nem agente, ninguém fica perguntando", async ({ page, api, home }) => {
    await page.clock.install();
    await page.goto(home);
    await page.getByRole("button", { name: /Maria Helena/ }).click();
    await expect(page.getByRole("log")).toContainText(/R\$\s500/);
    await page.clock.runFor(30_000);
    expect(api.callsTo("unified/session")).toHaveLength(0);
  });
});

test.describe("seus dados", () => {
  test("baixa o que o servidor guarda, em um arquivo", async ({ page, api, copy, home }) => {
    await new Fernanda(api).resume(page);
    await api.reply("me/data", { profile: { score: 680 }, decisions: [] });
    await page.goto(home);
    const started = page.waitForEvent("download");
    await page.getByRole("button", { name: copy.my_data.download }).click();
    const file = await started;
    expect(file.suggestedFilename()).toBe(copy.my_data.file_name);
    expect(JSON.parse(await readFile(await file.path(), "utf8"))).toEqual({
      profile: { score: 680 },
      decisions: [],
    });
    expect(api.callsTo("me/data")[0].headers["x-session-id"]).toBe("sessao-de-fernanda");
  });

  test("apagar pergunta antes e recomeça em uma sessão nova", async ({ page, api, copy, home }) => {
    await new Fernanda(api).resume(page);
    await api.on("me", (route) => route.fulfill({ status: 204 }));
    await page.goto(home);
    await page.getByRole("button", { name: copy.my_data.delete }).click();
    const question = page.getByRole("group", { name: copy.my_data.confirm_title });
    await expect(question).toBeFocused();
    expect(api.callsTo("me")).toHaveLength(0);

    await question.getByRole("button", { name: copy.my_data.confirm, exact: true }).click();
    await expect(page.getByText(copy.my_data.deleted)).toBeVisible();
    await expect(question).toHaveCount(0);
    await expect(page.getByRole("log")).toContainText("CPF");
    await expect(page.getByRole("banner")).not.toContainText("Fernanda");
    // A sessão não existe mais: despedir-se dela só criaria outra.
    expect(api.callsTo("unified/chat")).toHaveLength(0);
  });

  test("apagar uma sessão que já acabou não diz que apagou", async ({ page, api, copy, home }) => {
    await new Fernanda(api).resume(page);
    await api.reply("me", { detail: "Session not found" }, 404);
    await page.goto(home);
    await page.getByRole("button", { name: copy.my_data.delete }).click();
    await page.getByRole("button", { name: copy.my_data.confirm, exact: true }).click();
    await expect(page.getByText("Session not found")).toBeVisible();
    await expect(page.getByText(copy.my_data.deleted)).toHaveCount(0);
  });

  test("reiniciar troca a conversa pela da cópia nova", async ({ page, api, copy, home }) => {
    const fernanda = new Fernanda(api);
    await fernanda.resume(page);
    await api.reply("unified/demo-reset", fernanda.turn({ message_id: "r1", revision: 3 }));
    await api.reply("agent-access", fernanda.access());
    await page.goto(home);
    await expect(page.getByRole("log")).toContainText(fernanda.text.asked);
    await expect(page.getByRole("button", { name: copy.agent_access.manage })).toBeVisible();
    await api.reply("agent-access", fernanda.access({ expires_at: null, max_amount: null }));
    await page.getByRole("button", { name: copy.my_data.reset }).click();
    // O acesso dado a um agente era da cópia antiga, mesmo com o id da sessão igual.
    await expect(page.getByRole("button", { name: copy.agent_access.open })).toBeVisible();
    await expect(page.getByRole("log")).toHaveText(new RegExp(fernanda.text.signedIn.slice(0, 20)));
    await expect(page.getByRole("log")).not.toContainText(fernanda.text.asked);
    expect(api.callsTo("unified/demo-reset")[0].body).toMatchObject({
      session_id: "sessao-de-fernanda",
    });
  });

  test("um servidor sem estes recursos não mostra nenhum deles", async ({ page, copy, home }) => {
    await page.goto(home);
    await page.getByRole("button", { name: /Maria Helena/ }).click();
    await expect(page.getByRole("banner")).toContainText("Maria");
    await expect(page.getByRole("heading", { name: copy.my_data.title })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: copy.agent_access.title })).toHaveCount(0);
  });
});

test.describe("conecte sua IA", () => {
  const TOKEN = "ba_demo_8Qw2nZ4rT7yLkP0sVbX3mC6hJ9dF1gAe";

  test("cria um acesso, mostra o token uma vez, acompanha as chamadas e revoga", async ({
    page,
    api,
    copy,
    home,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const fernanda = new Fernanda(api);
    await fernanda.resume(page);
    let active = false;
    await api.on("agent-access", (route) => {
      const method = route.request().method();
      if (method === "DELETE") {
        active = false;
        return route.fulfill({ status: 204 });
      }
      if (method === "POST") active = true;
      const access = fernanda.access({
        ...(method === "POST" && { token: TOKEN }),
        ...(!active && { expires_at: null, max_amount: null }),
        calls: active ? [{ tool: "get_credit_summary", at: "2026-12-30T17:20:00Z", outcome: "ok" }] : [],
      });
      return route.fulfill({ json: access });
    });
    await page.goto(home);
    const t = copy.agent_access;
    const opener = page.getByRole("button", { name: t.open });
    await opener.click();
    const sheet = page.getByRole("dialog", { name: t.title });
    await sheet.getByRole("textbox", { name: t.max_amount }).fill("7000");
    await sheet.getByRole("button", { name: t.create }).click();

    await expect(sheet.getByText(TOKEN, { exact: true })).toBeVisible();
    await expect(sheet.getByText("get_credit_summary")).toBeVisible();
    const created = api.callsTo("agent-access").find((call) => call.body.max_amount);
    expect(created!.body).toMatchObject({ max_amount: 7000, session_id: "sessao-de-fernanda" });
    await sheet.getByRole("button", { name: t.copy_of.replace("{what}", t.config) }).click();
    const config = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
    expect(config.mcpServers["banco-agil"].headers.Authorization).toBe(`Bearer ${TOKEN}`);

    // Selecionar o token arrastando até fora da janela não pode fechá-la: ele não aparece de novo.
    const box = (await sheet.getByText(TOKEN, { exact: true }).boundingBox())!;
    await page.mouse.move(box.x + box.width - 4, box.y + 6);
    await page.mouse.down();
    await page.mouse.move(40, box.y + 6, { steps: 4 });
    await page.mouse.up();
    await expect(sheet.getByText(TOKEN, { exact: true })).toBeVisible();

    // Fechar e abrir de novo não traz o token de volta.
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await page.getByRole("button", { name: t.manage }).click();
    await expect(sheet.getByText(t.token_gone)).toBeVisible();
    await expect(sheet.getByText(TOKEN)).toHaveCount(0);

    await sheet.getByRole("button", { name: t.revoke }).click();
    await expect(sheet.getByRole("button", { name: t.create })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
  });

  test("o pedido de um agente aparece na conversa sem o cliente falar", async ({
    page,
    api,
    copy,
    home,
  }) => {
    const fernanda = new Fernanda(api);
    await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-fernanda"));
    const signedIn = { id: "m1", role: "assistant" as const, content: fernanda.text.signedIn };
    const quiet = api.snapshot([signedIn], {
      session_id: "sessao-de-fernanda",
      user_name: "Fernanda",
      account: "sandbox",
      revision: 1,
    });
    await api.reply("unified/session", quiet);
    await api.reply("agent-access", fernanda.access());
    await page.clock.install();
    await page.goto(home);
    await expect(page.getByRole("button", { name: copy.agent_access.manage })).toBeVisible();

    await api.reply("unified/session", {
      ...quiet,
      revision: 2,
      messages: [signedIn, { id: "m2", role: "assistant", content: fernanda.text.proposal }],
      proposed_action: {
        id: "acao-1",
        type: "limit_increase",
        current: 8000,
        proposed: 12000,
        expected_outcome: "approved",
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
        origin: "external_agent",
      },
    });
    await page.clock.runFor(5_100);
    await expect(page.getByRole("log")).toContainText(fernanda.text.proposal);
    await expect(
      page.getByRole("button", { name: copy.credit.confirm.confirm }).first()
    ).toBeVisible();
  });
});

test.describe("no celular", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("o painel abre pelo cabeçalho, fecha com Esc e devolve o foco", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await new Fernanda(api).resume(page);
    await api.reply("unified/chat", api.limit());
    await page.goto(home);
    const opener = page.getByRole("button", { name: copy.header.open_panel });
    await opener.click();
    const sheet = page.getByRole("dialog", { name: copy.panel.title });
    await expect(sheet).toContainText("Fernanda");
    await expect(sheet.getByRole("button", { name: copy.my_data.reset })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(opener).toBeFocused();

    // Usar um serviço fecha a janela, para a resposta aparecer.
    await opener.click();
    await sheet.getByRole("button", { name: copy.chips.consultar_limite.label }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole("log")).toContainText(/R\$\s500/);
  });

  test("a janela se fecha se a tela crescer e o painel já couber ao lado", async ({
    page,
    copy,
    home,
  }) => {
    await page.goto(home);
    await page.getByRole("button", { name: copy.header.open_panel }).click();
    const sheet = page.getByRole("dialog", { name: copy.panel.title });
    await expect(sheet).toBeVisible();
    await page.setViewportSize({ width: 1024, height: 700 });
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole("complementary", { name: copy.panel.region })).toBeVisible();
  });
});

for (const [width, colorScheme] of [
  [320, "light"],
  [375, "dark"],
  [768, "light"],
  [1280, "dark"],
] as const) {
  test.describe(`${width} px, ${colorScheme}`, () => {
    test.use({ viewport: { width, height: 800 }, colorScheme });

    test("o pedido em aberto e o acesso do agente passam no axe", async ({
      page,
      api,
      copy,
      home,
    }) => {
      const fernanda = new Fernanda(api);
      await fernanda.resume(page);
      await api.reply(
        "agent-access",
        fernanda.access({
          calls: [
            { tool: "propose_limit_increase", at: "2026-12-30T17:22:00Z", outcome: "refused" },
          ],
        })
      );
      await page.goto(home);
      await expect(page.getByRole("link", { name: copy.review.handoff.action })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBe(0);
      await expectAccessible(page);

      if (width < 768) {
        await page.getByRole("button", { name: copy.header.open_panel }).click();
        await page.getByRole("dialog").getByRole("button", { name: copy.my_data.delete }).click();
        await expectAccessible(page);
      }
      await page
        .getByRole("button", { name: copy.agent_access.manage })
        .locator("visible=true")
        .click();
      const sheet = page.getByRole("dialog", { name: copy.agent_access.title });
      await expect(sheet.getByText("propose_limit_increase")).toBeVisible();
      expect(await sheet.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
      await expectAccessible(page);
    });
  });
}
