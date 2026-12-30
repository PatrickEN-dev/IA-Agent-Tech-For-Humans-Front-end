import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const SIZES = [
  { width: 375, height: 667 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBe(0);
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
}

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
        await expectNoSidewaysScroll(page);
        await expectAccessible(page);
        await testInfo.attach(name, { body: await page.screenshot(), contentType: "image/png" });
      };

      await page.goto(home);
      await expect(page.getByText("Maria").first()).toBeAttached();
      await expect(page.getByRole("textbox", { name: copy.composer.label })).toBeInViewport();
      await check("entrada");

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

test("em um notebook baixo, o fim do painel lateral ainda é alcançável", async ({
  page,
  copy,
  home,
}) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto(home);
  await expect(page.getByRole("button", { name: /Patricia Souza/ })).toBeVisible();
  const safety = page.getByText(copy.panel.safety_text);
  await safety.scrollIntoViewIfNeeded();
  await expect(safety).toBeInViewport({ ratio: 1 });
});

test.describe("tema", () => {
  test.use({ colorScheme: "dark" });

  test("segue o sistema, e a escolha manual sobrevive", async ({ page, home }) => {
    const theme = () => page.locator("html").getAttribute("data-theme");
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.goto(home);
    await expect(page.getByRole("button", { name: /Maria Helena/ })).toBeVisible();
    expect(await theme()).toBe("dark");
    expect(await background()).toBe("rgb(12, 17, 24)");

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
