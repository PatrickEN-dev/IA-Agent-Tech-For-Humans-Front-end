import { expect, test } from "./fixtures";
import { Fernanda, PROTOCOL } from "./people.data";

/** No chat, tudo em que outra parte age: o analista, um agente de fora, o dono dos dados. */

test.describe("enquanto um pedido espera", () => {
  test("ao recarregar, o convite para decidir já está à vista", async ({ page, api, copy, home }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await new Fernanda(api).resume(page);
    await page.goto(home);
    await expect(page.getByRole("link", { name: copy.credit.decision.decide })).toBeInViewport({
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
    await api.notOffered("demo/personas");
    await page.goto(home);
    await expect(page.getByRole("log")).toContainText(PROTOCOL);
    await expect(page.getByRole("link", { name: copy.credit.decision.decide })).toHaveCount(0);
  });
});
