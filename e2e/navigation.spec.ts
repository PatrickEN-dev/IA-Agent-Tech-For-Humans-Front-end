import type { Page } from "@playwright/test";
import { turnTrace } from "../src/test/builders";
import { expectAccessible, expectSound } from "./checks";
import { expect, onSafari, test, type MockApi } from "./fixtures";

/** A barra do topo, o menu do celular e o caminho entre as três páginas. */

/** O que a barra desenha, da esquerda para a direita, sem um item por cima do outro. */
async function expectTidyBar(page: Page) {
  const gaps = await page.getByRole("banner").evaluate((bar) => {
    // Só a primeira linha: abaixo dela uma página pode ter um aviso, com o próprio botão.
    const boxes = [...bar.firstElementChild!.querySelectorAll("button, nav, a")]
      .filter((item) => !item.parentElement!.closest("nav, a"))
      .map((item) => item.getBoundingClientRect())
      .filter((box) => box.width > 1)
      .sort((a, b) => a.left - b.left);
    return boxes.slice(1).map((box, index) => box.left - boxes[index].right);
  });
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(4);
}

/** Entra como Maria, com bastidores: é quando a barra tem mais o que mostrar. */
async function signIn(page: Page, api: MockApi) {
  const trace = turnTrace({ locale: api.locale });
  await api.reply("unified/demo-login", api.signedIn({ trace }));
  await page.getByRole("button", { name: /Maria/ }).locator("visible=true").first().click();
  await expect(page.getByRole("log")).toContainText("Score 315");
}

for (const width of [320, 375, 768, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`${width} px, ${colorScheme}`, onSafari(width, colorScheme), () => {
      test.use({ viewport: { width, height: 720 }, colorScheme });
      const isPhone = width < 768;

      test("a barra cabe e está completa, antes e depois de entrar", async ({
        page,
        api,
        copy,
        home,
      }, testInfo) => {
        const shot = async (name: string) =>
          testInfo.attach(name, { body: await page.screenshot(), contentType: "image/png" });
        const bar = page.getByRole("banner");
        const opener = bar.getByRole("button", { name: copy.header.open_menu });
        const theme = page.getByRole("button", { name: copy.header.toggle_theme });
        const behind = page.getByRole("switch", { name: copy.trace.switch });
        await page.goto(home);
        await expect(bar.getByRole("navigation", { name: copy.header.language })).toBeVisible();

        if (isPhone) {
          await expect(theme).toHaveCount(0);
          await opener.click();
          const menu = page.getByRole("dialog", { name: copy.header.menu });
          await expect(theme).toBeVisible();
          for (const path of ["/how-it-works", "/review"]) {
            await expect(menu.locator(`a[href="${home}${path}"]`)).toBeVisible();
          }
          // Nada foi respondido ainda, então não há bastidores para ligar.
          await expect(behind).toHaveCount(0);
          await expectSound(page);
          await shot("menu, antes");
          await page.keyboard.press("Escape");
          await expect(opener).toBeFocused();
        } else {
          await expect(opener).toHaveCount(0);
          const nav = bar.getByRole("navigation", { name: copy.entry.project.nav });
          // O do GitHub sai da barra no tablet, onde os outros já a enchem.
          await expect(nav.getByRole("link")).toHaveCount(width < 900 ? 2 : 3);
        }
        await expectTidyBar(page);
        await expectSound(page);
        await shot("antes");

        await signIn(page, api);
        await expect(bar.getByRole("button", { name: copy.header.end_service })).toBeInViewport({
          ratio: 1,
        });
        await expectTidyBar(page);
        await expectSound(page);
        await shot("depois");

        if (isPhone) await opener.click();
        await expect(theme).toBeVisible();
        await expect(behind).toBeChecked();
        await behind.click();
        await expect(behind).not.toBeChecked();
        await expect(page.getByText(copy.trace.no_model)).toHaveCount(0);
        await expectAccessible(page);
        await shot("bastidores desligados");
      });

      test("as páginas levam umas às outras", async ({ page, api, copy, home }, testInfo) => {
        for (const path of ["demo/metrics", "demo/evals", "demo/guard-lab"]) {
          await api.notOffered(path);
        }
        // Na barra em tela larga, e no rodapé no celular. Quem decide é a página: o Safari desconta da
        // largura a barra de rolagem, e com 768 px ainda mostra a versão do celular.
        const follow = async (path: string) => {
          // Uma parte que a API não oferece some quando a resposta chega, e o rodapé sobe. Um clique bem
          // nessa hora cai onde o link estava.
          await page.waitForLoadState("networkidle");
          const isWide = await page.evaluate(() => matchMedia("(min-width: 768px)").matches);
          await page
            .getByRole(isWide ? "banner" : "contentinfo")
            .locator(`a[href="${home}${path}"]`)
            .click();
        };

        await page.goto(`${home}/how-it-works`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.how.title);
        for (const idea of ["agents", "vectors", "streaming", "insights"] as const) {
          await expect(page.getByText(copy.how.omitted[idea].what)).toBeVisible();
        }
        await expectTidyBar(page);

        await follow("/review");
        await expect(page).toHaveURL(new RegExp(`${home}/review$`));
        await expect(page.getByRole("heading", { name: copy.review.empty.title })).toBeVisible();
        await expectTidyBar(page);
        await expectSound(page);
        await testInfo.attach("mesa", { body: await page.screenshot(), contentType: "image/png" });

        await follow("/how-it-works");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.how.title);
        // No texto sobre a análise humana há um segundo caminho para a mesa.
        await page.getByRole("main").locator(`a[href="${home}/review"]`).click();
        await expect(page).toHaveURL(new RegExp(`${home}/review$`));
      });
    });
  }
}

test("o sitemap tem as três páginas nos dois idiomas", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const path of ["", "/how-it-works", "/review"]) {
    expect(sitemap).toContain(`/pt${path}</loc>`);
    expect(sitemap).toContain(`/en${path}</loc>`);
  }
});
