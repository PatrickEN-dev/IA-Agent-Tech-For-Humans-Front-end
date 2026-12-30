import type { Page } from "@playwright/test";
import { decision } from "../src/test/builders";
import type { Simulation } from "../src/types/api";
import { expectNoPageScroll, expectNoSidewaysScroll } from "./checks";
import { expect, gate, SAFARI, test, type MockApi } from "./fixtures";
import { Fernanda } from "./people.data";

/** O que só aparece em um celular de verdade: dedo, teclado na tela, aparelho deitado, letra grande. */

const LONG = Array.from({ length: 30 }, (_, index) => `Linha ${index + 1} da resposta.`).join("\n\n");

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
  counterfactuals: [],
};

/** Volta a uma conversa que já tem estas mensagens. */
async function resume(page: Page, api: MockApi, home: string, ...last: Parameters<MockApi["snapshot"]>) {
  await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-maria"));
  await api.reply("unified/session", api.snapshot(...last));
  await page.goto(home);
  await expect(page.getByRole("log")).toBeVisible();
}

const history = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    role: index % 2 ? ("assistant" as const) : ("user" as const),
    content: `Mensagem ${index}`,
  }));

/** Onde um texto da conversa começa, contado do topo da lista. Negativo: já passou da borda. */
const topInLog = (page: Page, text: string) =>
  page
    .getByRole("log")
    .getByText(text, { exact: true })
    .last()
    .evaluate((element) => {
      const list = element.closest('[role="log"]')!.getBoundingClientRect();
      return Math.round(element.getBoundingClientRect().top - list.top);
    });

test.describe("em pé, com o dedo", SAFARI, () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("uma resposta longa começa à vista, com o nome de quem fala, e ninguém parece ter subido", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await resume(page, api, home, history(12));
    const answer = gate();
    await api.on("unified/chat", async (route) => {
      await answer.opened;
      await route.fulfill({ json: api.signedIn({ message: LONG }) });
    });
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await field.fill("oi");
    await field.press("Enter");
    await expect(page.getByRole("log")).toContainText(copy.conversation.typing);
    answer.open();

    await expect(page.getByText("Linha 1 da resposta.", { exact: true })).toBeInViewport({ ratio: 1 });
    // A linha com o nome e a hora fica inteira acima do balão.
    await expect.poll(() => topInLog(page, copy.conversation.assistant)).toBeGreaterThanOrEqual(0);
    await page.waitForTimeout(400);
    expect(await topInLog(page, copy.conversation.assistant)).toBeGreaterThanOrEqual(0);
  });

  test("quem volta encontra o começo da última resposta, e não o rodapé dela", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await resume(page, api, home, [...history(7), { role: "assistant", content: LONG }]);
    await expect(page.getByText("Linha 1 da resposta.", { exact: true })).toBeInViewport({ ratio: 1 });
    expect(await topInLog(page, copy.conversation.assistant)).toBeGreaterThanOrEqual(0);
  });

  test("uma conversa longa rola na lista dela, sem outra rolagem escondida", async ({
    page,
    api,
    home,
  }) => {
    // Os cards têm textos só para leitor de tela, posicionados fora do fluxo: eram eles que esticavam a
    // página por trás da lista.
    const cards = history(41).map((message, index) =>
      message.role === "assistant"
        ? { ...message, decision: decision({ protocol: `BA-2026-${index}` }) }
        : message
    );
    await resume(page, api, home, cards);
    await expectNoPageScroll(page);
    const main = page.getByRole("main");
    expect(await main.evaluate((box) => box.scrollHeight - box.clientHeight)).toBe(0);
  });

  test("pedir revisão deixa à vista o que mudou, e não o começo da resposta", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await page.setViewportSize({ width: 390, height: 560 });
    await resume(page, api, home, [{ role: "assistant", content: LONG, decision: decision() }]);
    await api.reply(
      "decisions/BA-2026-7F3K9Q/review",
      decision({ outcome: "pending_review", can_request_review: false })
    );
    await page.getByRole("button", { name: copy.credit.review.open }).click();
    await page.getByRole("button", { name: copy.credit.review.send }).click();
    const sent = page.getByText(copy.credit.review.sent);
    await expect(sent).toBeFocused();
    await page.waitForTimeout(400);
    await expect(sent).toBeInViewport({ ratio: 1 });
  });

  test("tocar em um botão não o deixa pintado como se o mouse estivesse em cima", async ({
    page,
    home,
  }) => {
    await page.goto(home);
    const persona = page.getByRole("button", { name: /Camila/ }).locator("visible=true");
    const color = () => persona.evaluate((button) => getComputedStyle(button).backgroundColor);
    const before = await color();
    await persona.hover();
    await page.waitForTimeout(300);
    expect(await color()).toBe(before);
  });

  test("com o teclado do iPhone por cima, a conversa cabe no que sobrou", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await resume(page, api, home, history(30));
    /** O Safari diminui só a área visível: a página não fica sabendo de outro jeito. */
    const visible = (height: number, scale = 1) =>
      page.evaluate(
        ([value, zoom]) => {
          const viewport = window.visualViewport!;
          Object.defineProperty(viewport, "height", { configurable: true, get: () => value });
          Object.defineProperty(viewport, "scale", { configurable: true, get: () => zoom });
          viewport.dispatchEvent(new Event("resize"));
        },
        [height, scale]
      );
    const field = page.getByRole("textbox", { name: copy.composer.label });
    const bottom = async () => {
      const box = (await field.boundingBox())!;
      return Math.round(box.y + box.height);
    };

    await visible(460);
    await expect.poll(bottom).toBeLessThanOrEqual(460);
    await expect(page.getByRole("banner")).toBeInViewport({ ratio: 1 });

    await visible(844);
    await expect.poll(bottom).toBeGreaterThan(700);
    // Ampliar com os dedos também diminui a área visível, e não é um teclado.
    await visible(422, 2);
    await page.waitForTimeout(100);
    expect(await bottom()).toBeGreaterThan(700);
  });

  test("no Android, a página avisa que o teclado encolhe a tela", async ({ page, home }) => {
    await page.goto(home);
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
      "content",
      /interactive-widget=resizes-content/
    );
  });

  test("a folha do acesso volta ao começo, onde está o token que só aparece uma vez", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await page.setViewportSize({ width: 390, height: 500 });
    const fernanda = new Fernanda(api);
    await fernanda.resume(page);
    const token = "ba_demo_token-que-so-aparece-uma-vez";
    await api.on("agent-access", (route) =>
      route.fulfill({
        json:
          route.request().method() === "POST"
            ? fernanda.access({ token })
            : fernanda.access({ expires_at: null, max_amount: null }),
      })
    );
    await page.goto(home);
    const t = copy.agent_access;
    await page.getByRole("button", { name: copy.header.open_menu }).click();
    await page.getByRole("button", { name: t.open }).click();
    const sheet = page.getByRole("dialog", { name: t.title });
    await sheet.getByRole("button", { name: t.create }).click();
    await expect(sheet.getByRole("group", { name: t.active })).toBeFocused();
    await expect(sheet.getByRole("heading", { name: t.active })).toBeInViewport({ ratio: 1 });
  });
});

test.describe("deitado", SAFARI, () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test("a primeira tela mostra um roteiro inteiro, e tudo se alcança rolando", async ({
    page,
    copy,
    home,
  }) => {
    await page.goto(home);
    await expect(page.getByRole("link", { name: copy.entry.scene.denial.title })).toBeInViewport({
      ratio: 1,
    });
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await field.scrollIntoViewIfNeeded();
    await expect(field).toBeInViewport({ ratio: 1 });
    await expectNoSidewaysScroll(page);
  });

  test("a conversa fica com quase metade da altura, e os atalhos em uma linha só", async ({
    page,
    api,
    copy,
    home,
  }) => {
    await resume(page, api, home, history(12));
    const chips = page.getByRole("group", { name: copy.chips.group }).getByRole("button");
    await expect(chips).toHaveCount(4);
    const tops = await chips.evaluateAll((all) => all.map((chip) => chip.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
    const log = (await page.getByRole("log").boundingBox())!;
    expect(log.height).toBeGreaterThan(170);
    await expectNoPageScroll(page);
    // Quem digita na tela não tem uma tecla Enter para apertar.
    await expect(page.getByText(copy.composer.enter_to_send)).toBeHidden();
  });
});

test.describe("com a letra em 200%", SAFARI, () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("com o aparelho deitado, a barra de cada página também cabe", async ({ page, api, home }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    for (const path of [home, `${home}/how-it-works`, `${home}/review`]) {
      await page.goto(path);
      await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
      await expectNoSidewaysScroll(page);
    }
    // O pior caso é o da conversa: a barra tem mais botões, e o rodapé disputa a altura com ela.
    const denied = { ...history(2)[1], decision: decision() };
    await resume(page, api, home, [...history(4), denied]);
    await page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    await expectNoSidewaysScroll(page);
    // Eram 112 px, menos que três linhas de texto.
    expect((await page.getByRole("log").boundingBox())!.height).toBeGreaterThan(150);
    // O protocolo do painel ao lado se partia em qualquer letra. Agora só depois de um hífen, se preciso.
    const lines = await page
      .getByRole("complementary")
      .getByText(denied.decision.protocol)
      .evaluate((element) => {
        const text = element.firstChild as Text;
        const tops = [...text.data].map((_, index) => {
          const range = document.createRange();
          range.setStart(text, index);
          range.setEnd(text, index + 1);
          return range.getBoundingClientRect().top;
        });
        return [...text.data].reduce(
          (all, letter, index) => all + (index > 0 && tops[index] > tops[index - 1] + 4 ? "\n" : "") + letter,
          ""
        );
      });
    for (const line of lines.split("\n").slice(0, -1)) expect(line).toMatch(/-$/);
  });

  test("a barra, a conversa e o simulador quebram linha, e nada sai da tela", async ({
    page,
    api,
    copy,
    home,
  }) => {
    const zoom = () => page.evaluate(() => void (document.documentElement.style.fontSize = "200%"));
    await api.reply("credit/simulate", SIMULATION);
    await resume(page, api, home, [{ role: "assistant", content: "Resposta", decision: decision() }]);
    await zoom();
    await expectNoSidewaysScroll(page);
    for (const control of await page.getByRole("banner").locator("a:visible, button:visible").all()) {
      await expect(control).toBeInViewport({ ratio: 1 });
    }

    await page.getByRole("button", { name: copy.credit.simulator.open }).click();
    const sheet = page.getByRole("dialog", { name: copy.credit.simulator.title });
    await expect(sheet).toContainText(copy.credit.simulator.outcome.denied);
    await expectNoSidewaysScroll(page);
  });
});

test("com cores forçadas, o idioma em uso ainda se distingue do outro", async ({ page, home }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(home);
  const active = page.getByRole("banner").locator('a[aria-current="true"]');
  await expect(active).toHaveText(home === "/en" ? "EN" : "PT");
  // O navegador pinta todo fundo com a mesma cor. Só uma cor do sistema separa o que está escolhido.
  const [fill, highlight, canvas] = await active.evaluate((link) => {
    const sample = document.createElement("i");
    link.after(sample);
    const read = (color: string) => {
      sample.style.cssText = `forced-color-adjust: none; background-color: ${color}`;
      return getComputedStyle(sample).backgroundColor;
    };
    return [getComputedStyle(link).backgroundColor, read("Highlight"), read("Canvas")];
  });
  expect(fill).toBe(highlight);
  expect(fill).not.toBe(canvas);
});

test("a lista de clientes é pedida junto com a sessão, sem esperar por ela", SAFARI, async ({
  page,
  api,
  home,
}) => {
  const server = gate();
  await api.on("unified/init", async (route) => {
    await server.opened;
    await route.fulfill({ json: api.response() });
  });
  await page.goto(home);
  await expect.poll(() => api.callsTo("demo/personas").length).toBe(1);
  server.open();
  await expect(page.getByRole("button", { name: /Maria/ }).locator("visible=true")).toBeVisible();
  expect(api.callsTo("demo/personas")).toHaveLength(1);
});

test("o rodapé da conversa tem nome para quem navega por regiões", SAFARI, async ({ page, api, copy, home }) => {
  await resume(page, api, home, history(2));
  const footer = page.getByRole("group", { name: copy.composer.region });
  await expect(footer.getByRole("textbox", { name: copy.composer.label })).toBeVisible();
});
