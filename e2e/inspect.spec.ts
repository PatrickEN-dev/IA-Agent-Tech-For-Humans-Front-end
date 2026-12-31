
import { evalReport, metrics, rejection, scenarios } from "../src/test/demo";
import { expectSound } from "./checks";
import { expect, onSafari, test, type MockApi } from "./fixtures";

/** Bastidores no chat, a página "Como funciona" e o laboratório do guarda. */

const PAGE = "how-it-works";

async function mockDemo(api: MockApi) {
  await api.reply("demo/metrics", metrics());
  await api.reply("demo/evals", evalReport());
  await api.on("demo/guard-lab", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { scenarios: scenarios(api.locale) } });
    }
    const excerpt = api.locale === "en" ? "password" : "senha";
    const [denied] = scenarios(api.locale);
    return route.fulfill({
      json: rejection(denied.technical, [
        { rule: "credential", excerpt },
        { rule: "number_moved", excerpt: "720 > 310" },
      ]),
    });
  });
}

const SIZES = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

for (const viewport of SIZES) {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`${viewport.width} px, ${colorScheme}`, onSafari(viewport.width, colorScheme), () => {
      test.use({ viewport, colorScheme });

      test("a página inteira e o laboratório cabem na tela", async ({ page, api, copy, home }, testInfo) => {
        await mockDemo(api);
        await page.goto(`${home}/${PAGE}`);
        await expect(page.getByText(copy.how.evals.no_misses)).toBeVisible();
        await expect(page.getByText(copy.how.live.who_decided)).toBeVisible();

        const lab = page.getByRole("region", { name: copy.lab.title });
        await lab.getByRole("button", { name: copy.lab.attack.password.label }).click();
        await lab.getByRole("button", { name: copy.lab.check }).click();
        await expect(lab.getByRole("status")).toHaveText(copy.lab.verdict.rejected);
        await expect(lab.locator("mark")).toHaveCount(1);
        await expect(lab.getByText(/720 > 310/)).toBeVisible();

        await expectSound(page);
        // O que fica fechado também precisa caber, e uma tabela de cinco colunas é o mais difícil.
        for (const fold of await page.locator("summary").all()) await fold.click();
        await expect(page.getByRole("table", { name: copy.how.evals.development.title })).toBeVisible();
        await expectSound(page);
        await testInfo.attach("pagina", {
          body: await page.screenshot({ fullPage: true }),
          contentType: "image/png",
        });
      });
    });
  }
}

test("com a API fora do ar, a página se lê inteira e cada número tem nova tentativa", async ({
  page,
  api,
  copy,
  home,
}) => {
  for (const path of ["demo/metrics", "demo/evals", "demo/guard-lab"]) {
    await api.on(path, (route) => route.abort());
  }
  await page.goto(`${home}/${PAGE}`);
  for (const section of ["rules", "guard", "policy", "review", "evals", "live", "limits", "code"] as const) {
    await expect(page.getByRole("heading", { name: copy.how[section].title, exact: true })).toBeVisible();
  }
  await expect(page.getByText(copy.errors.network)).toHaveCount(3);

  await mockDemo(api);
  const live = page.getByRole("region", { name: copy.how.live.title });
  await live.getByRole("button", { name: copy.how.remote.retry }).click();
  await expect(live.getByText(copy.how.live.who_decided)).toBeVisible();
});

test("fora do modo demo o laboratório some e o resto da página fica", async ({
  page,
  api,
  copy,
  home,
}) => {
  for (const path of ["demo/metrics", "demo/evals", "demo/guard-lab"]) {
    await api.notOffered(path);
  }
  await page.goto(`${home}/${PAGE}`);
  await expect(page.getByText(copy.how.live.missing)).toBeVisible();
  await expect(page.getByText(copy.how.evals.missing)).toBeVisible();
  await expect(page.getByText(copy.lab.title)).toHaveCount(0);
  await expect(page.getByText(copy.how.guard.claim)).toBeVisible();
});

test("o endereço com #lab abre no laboratório, e o cabeçalho dele continua à vista", async ({
  page,
  api,
  copy,
  home,
}) => {
  await mockDemo(api);
  await page.goto(`${home}/${PAGE}#lab`);
  await expect(page.getByRole("textbox", { name: copy.lab.rewrite })).toBeVisible();
  await expect(page.getByRole("heading", { name: copy.lab.title })).toBeInViewport();
});

test("o limite de uso do laboratório é explicado, e o texto do visitante fica", async ({
  page,
  api,
  copy,
  home,
}) => {
  await mockDemo(api);
  await page.goto(`${home}/${PAGE}`);
  const field = page.getByRole("textbox", { name: copy.lab.rewrite });
  await field.fill("<img src=x onerror=alert(1)>");
  await api.refuse("demo/guard-lab", "rate_limited");
  await page.getByRole("button", { name: copy.lab.check }).click();
  await expect(page.getByRole("status").filter({ hasText: "60 s" })).toBeVisible();
  await expect(field).toHaveValue("<img src=x onerror=alert(1)>");
  expect(api.callsTo("demo/guard-lab").at(-1)!.body).toEqual({
    scenario_id: "denied",
    rewrite: "<img src=x onerror=alert(1)>",
    country: "BR",
    locale: api.locale,
  });
});

test("um número de Social Security escrito no laboratório não sai do navegador", async ({
  page,
  api,
  copy,
  home,
}) => {
  await mockDemo(api);
  await page.goto(`${home}/${PAGE}`);
  const lab = page.getByRole("region", { name: copy.lab.title });
  const field = lab.getByRole("textbox", { name: copy.lab.rewrite });
  await field.pressSequentially("my ssn is 000-12-3456");
  await expect(lab.getByRole("alert")).toHaveText(copy.errors.ssn_in_text);
  await field.press("Tab");
  await expect(lab.getByRole("button", { name: copy.lab.check })).toBeDisabled();
  await expect(field).toHaveValue("my ssn is 000-12-3456");
  expect(api.callsTo("demo/guard-lab").filter(({ body }) => "rewrite" in body)).toEqual([]);
});

test("a troca de idioma continua na página, e ela está no sitemap", async ({ page, api, home }) => {
  await mockDemo(api);
  await page.goto(`${home}/${PAGE}`);
  const [other, link] = home === "/en" ? ["/pt", /^PT/] : ["/en", /^EN/];
  await page.getByRole("banner").getByRole("link", { name: link }).click();
  await expect(page).toHaveURL(new RegExp(`${other}/${PAGE}$`));

  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`/pt/${PAGE}`);
  expect(sitemap).toContain(`/en/${PAGE}`);
});
