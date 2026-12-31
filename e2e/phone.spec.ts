import type { Page } from "@playwright/test";
import { decision } from "../src/test/builders";
import type { Simulation } from "../src/types/api";
import { expectNoPageScroll, expectNoSidewaysScroll } from "./checks";
import { expect, SAFARI, test, type MockApi } from "./fixtures";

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
});

test.describe("deitado", SAFARI, () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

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
  });
});

test.describe("com a letra em 200%", SAFARI, () => {
  test.use({ viewport: { width: 390, height: 844 } });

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

    await page.getByRole("button", { name: copy.credit.decision.see_why }).click();
    const sheet = page.getByRole("dialog", { name: copy.credit.decision.why });
    await expect(sheet).toContainText(copy.credit.simulator.outcome.denied);
    await expectNoSidewaysScroll(page);
  });
});

test("o rodapé da conversa tem nome para quem navega por regiões", SAFARI, async ({ page, api, copy, home }) => {
  await resume(page, api, home, history(2));
  const footer = page.getByRole("group", { name: copy.composer.region });
  await expect(footer.getByRole("textbox", { name: copy.composer.label })).toBeVisible();
});
