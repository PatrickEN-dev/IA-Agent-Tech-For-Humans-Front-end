import { expect, test } from "./fixtures";

test.describe("em um celular pequeno", () => {
  test.use({ viewport: { width: 375, height: 667 } });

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
