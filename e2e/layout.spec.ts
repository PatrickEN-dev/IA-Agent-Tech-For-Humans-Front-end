import type { Page } from "@playwright/test";
import { expectNoPageScroll, expectSound } from "./checks";
import { expect, gate, test } from "./fixtures";

const SIZES = [
  // 320 px é o mínimo do critério de refluxo da WCAG, e a tela de 1280 px com zoom de 400%.
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

const VARIANTS = SIZES.flatMap((size) =>
  (["light", "dark"] as const).map((colorScheme) => ({ size, colorScheme }))
);

for (const { size, colorScheme } of VARIANTS) {
  test.describe(`${size.width} px, ${colorScheme}`, () => {
    test.use({ viewport: size, colorScheme });

    test("da entrada ao encerramento, nada corta e nada falha no axe", async ({
      page,
      api,
      copy,
      home,
    }, testInfo) => {
      const check = async (name: string) => {
        await expectSound(page);
        await expectNoPageScroll(page);
        await testInfo.attach(name, { body: await page.screenshot(), contentType: "image/png" });
      };

      await page.goto(home);
      await expect(page.getByText("Maria").first()).toBeAttached();
      await check("entrada");
      // No celular o campo está no fim da tela inicial, depois dos roteiros e dos clientes.
      const field = page.getByRole("textbox", { name: copy.composer.label });
      await field.scrollIntoViewIfNeeded();
      await expect(field).toBeInViewport({ ratio: 1 });
      await check("entrada, no fim da página");

      await page.getByRole("button", { name: /Maria/ }).locator("visible=true").first().click();
      const service = page.getByRole("button", { name: copy.chips.consultar_limite.label });
      await service.first().click();
      await expect(page.getByRole("log")).toContainText(/R\$\s500/);
      await expect(page.getByRole("button", { name: copy.header.end_service })).toBeInViewport();
      await check("limite");

      await api.reply("unified/chat", {}, 503);
      await page.getByRole("button", { name: copy.chips.yes.label, exact: true }).click();
      await expect(page.getByRole("alert").first()).toBeVisible();
      await check("falha");

      await api.reply(
        "unified/chat",
        api.signedIn({ state: "interview_confirm", expects: "yes_no", available_actions: ["cancelar"] })
      );
      await page.getByRole("button", { name: copy.conversation.try_again }).click();
      await expect(page.getByRole("progressbar")).toBeVisible();
      await check("entrevista");

      await api.reply("unified/chat", api.signedIn({ state: "goodbye", message: api.replies.goodbye }));
      await page.getByRole("button", { name: copy.chips.cancel.label }).click();
      await expect(page.getByRole("heading", { name: copy.end.title })).toBeVisible();
      await check("encerramento");
    });
  });
}

test.describe("em um celular pequeno", () => {
  test.use({ viewport: { width: 375, height: 667 } });

  const WELCOME = {
    "/pt":
      "Olá! Bem-vindo ao Banco Ágil!\n\nSou seu assistente virtual e posso ajudar com:\n- Consultar limite de crédito\n- Solicitar aumento de limite\n- Cotação de moedas\n- Atualizar perfil financeiro\n\nPara começar, preciso validar sua identidade.\nQual é o seu CPF?",
    "/en":
      "Hello! Welcome to Banco Ágil!\n\nI'm your virtual assistant and I can help you with:\n- Check your credit limit\n- Request a limit increase\n- Exchange rates\n- Update your financial profile\n\nFirst, I need to confirm who you are.\nWhat is your CPF (Brazilian tax ID)?",
  };

  /** Distância entre o fim do texto e o fim da área visível da lista: negativa se está escondido. */
  const roomBelow = (page: Page, text: string) =>
    page
      .getByRole("log")
      .getByText(text)
      .evaluate((element) => {
        const list = element.closest('[role="log"]')!.getBoundingClientRect();
        return list.bottom - element.getBoundingClientRect().bottom;
      });

  test("a pergunta continua à vista quando os botões de entrada chegam depois", async ({
    page,
    api,
    copy,
    home,
  }) => {
    const personas = gate();
    await api.reply("unified/init", api.response({ message: "..." }));
    await api.reply("unified/chat", api.response({ message: WELCOME[home] }));
    await api.on("demo/personas", async (route) => {
      await personas.opened;
      await route.fulfill({ json: api.personas() });
    });
    await page.goto(home);
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await field.fill("oi");
    await field.press("Enter");
    const question = WELCOME[home].split("\n").at(-1)!;
    await expect(page.getByRole("log").getByText(question)).toBeVisible();

    personas.open();
    await expect(page.getByRole("button", { name: /Camila/ }).locator("visible=true")).toBeVisible();
    await expect.poll(() => roomBelow(page, question)).toBeGreaterThanOrEqual(0);
    await expect(page.getByRole("button", { name: copy.conversation.go_to_last })).toHaveCount(0);
  });

  test("o aviso de demora aparece sem precisar rolar", async ({ page, api, copy, home }) => {
    await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
    const history = Array.from({ length: 20 }, (_, index) => ({
      role: index % 2 ? ("assistant" as const) : ("user" as const),
      content: `Mensagem ${index}`,
    }));
    await api.reply("unified/session", api.snapshot(history));
    await api.on("unified/chat", () => new Promise(() => {}));
    await page.clock.install();
    await page.goto(home);
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await field.fill("oi");
    await field.press("Enter");
    await expect(page.getByRole("log").getByText("oi", { exact: true })).toBeVisible();
    await page.clock.runFor(4_500);
    await expect.poll(() => roomBelow(page, copy.conversation.still_waiting)).toBeGreaterThanOrEqual(0);
  });

  test("um valor sem espaços quebra dentro da coluna, e nada rola para o lado", async ({
    page,
    api,
    copy,
    home,
  }) => {
    const message = `Protocolo: ${"9".repeat(55)}\nLimite: R$ 1.000.000.000,00\n\n${"x".repeat(300)}`;
    await api.reply("unified/chat", api.signedIn({ message }));
    await page.goto(home);
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await field.fill("y".repeat(300));
    await field.press("Enter");
    const log = page.getByRole("log");
    await expect(log.locator("dl")).toBeVisible();
    expect(await log.evaluate((list) => list.scrollWidth - list.clientWidth)).toBe(0);
  });
});

test("em um notebook baixo, o fim do painel lateral ainda é alcançável", async ({
  page,
  copy,
  home,
}) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto(home);
  await page.getByRole("button", { name: /Patricia Souza/ }).click();
  // O que o assistente nunca pede é o último texto do painel de quem já entrou.
  const safety = page.getByText(copy.panel.safety_text);
  await safety.scrollIntoViewIfNeeded();
  await expect(safety).toBeInViewport({ ratio: 1 });
});

test("com o painel cortado pela borda, quem rola é ele, e não a página", async ({ page, home }) => {
  // Os textos só para leitor de tela são absolutos: os do painel esticavam a página por baixo dela.
  await page.setViewportSize({ width: 1366, height: 520 });
  await page.goto(home);
  await expect(page.getByRole("button", { name: /Patricia Souza/ })).toBeVisible();
  await expectNoPageScroll(page);
});

test("com o painel cheio e um nome sem espaços, só o painel rola, e nada passa da borda dele", async ({
  page,
  api,
  home,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  const user_name = "Wolfeschlegelsteinhausenbergerdorffwelchevoralternwarengewissenhaft";
  await api.reply("unified/demo-login", api.signedIn({ account: "sandbox", user_name }));
  await page.goto(home);
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  const panel = page.getByRole("complementary");
  await expect(panel).toContainText(user_name);
  expect(await panel.evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
});

test.describe("tema", () => {
  test.use({ colorScheme: "dark" });

  test("segue o sistema, e a escolha manual sobrevive", async ({ page, home }) => {
    const theme = () => page.locator("html").getAttribute("data-theme");
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.goto(home);
    await expect(page.getByRole("button", { name: /Maria Helena/ })).toBeVisible();
    expect(await theme()).toBe("dark");
    expect(await background()).toBe("rgb(32, 36, 34)");

    const toggle = page.getByRole("banner").getByRole("button").first();
    await toggle.click();
    expect(await theme()).toBe("light");
    await page.reload();
    expect(await theme()).toBe("light");

    // Trocar de idioma remonta a página inteira; o tema não pode piscar de volta.
    const other = home === "/en" ? /^PT/ : /^EN/;
    await page.getByRole("banner").getByRole("link", { name: other }).click();
    await expect(page).not.toHaveURL(new RegExp(`${home}$`));
    expect(await theme()).toBe("light");

    await toggle.click();
    expect(await theme()).toBe("dark");
    // De volta ao tema do sistema, a escolha não fica mais fixada.
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBeNull();
  });
});
