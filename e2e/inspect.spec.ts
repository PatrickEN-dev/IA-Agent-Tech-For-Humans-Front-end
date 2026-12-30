import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { evalReport, metrics, rejection, scenarios } from "../src/test/demo";
import type { TurnTrace } from "../src/types/api";
import { expect, test, type MockApi } from "./fixtures";

/** Bastidores no chat, a página "Como funciona" e o laboratório do guarda. */

const PAGE = "how-it-works";

const STEPS = {
  "pt-BR": [
    ["Regra reconheceu o pedido", "consultar o limite: “limite”"],
    ["Política de crédito", "Score 315, teto de R$ 1.000,00"],
    ["Modelo sugere uma abertura", "Resposta com valor, decisão ou dado de cadastro: só o código escreve"],
  ],
  en: [
    ["A rule recognised the request", "see the limit: “limit”"],
    ["Credit policy", "Score 315, ceiling of R$ 1,000.00"],
    ["Model suggests an opening line", "This reply has an amount, a decision or sign-in details, so only the code writes it"],
  ],
};

function traceOf(api: MockApi, overrides: Partial<TurnTrace> = {}): TurnTrace {
  const [intent, policy, llm] = STEPS[api.locale];
  return {
    request_id: "3f0c1f7a9b2d4e58",
    locale: api.locale,
    total_ms: 3.2,
    decided_by: "rule",
    steps: [
      { kind: "intent", label: intent[0], detail: intent[1], ms: 0.4, status: "ok" },
      { kind: "policy", label: policy[0], detail: policy[1], ms: 1.1, status: "ok" },
      { kind: "llm", label: llm[0], detail: llm[1], ms: null, status: "skipped" },
    ],
    llm: { calls: 0, model: null, input_tokens: 0, output_tokens: 0, cost_usd: 0 },
    policy_version: "2027.1",
    ...overrides,
  };
}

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

async function expectSound(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBe(0);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
}

const SIZES = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

for (const viewport of SIZES) {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`${viewport.width} px, ${colorScheme}`, () => {
      test.use({ viewport, colorScheme });

      test("os bastidores abrem, cabem na tela e devolvem o foco", async ({
        page,
        api,
        copy,
        home,
      }, testInfo) => {
        const shot = async (name: string) =>
          testInfo.attach(name, { body: await page.screenshot(), contentType: "image/png" });

        await api.reply("unified/init", api.response({ trace: traceOf(api, { decided_by: "state", policy_version: null }) }));
        await api.reply("unified/demo-login", api.signedIn({ trace: traceOf(api, { decided_by: "persona", policy_version: null }) }));
        await api.reply("unified/chat", api.limit({ trace: traceOf(api) }));
        await page.goto(home);
        await page.getByRole("button", { name: /Maria/ }).locator("visible=true").first().click();
        await page.getByRole("button", { name: copy.chips.consultar_limite.label }).first().click();

        const line = page.getByRole("button", { name: new RegExp(`${copy.trace.decided_by.rule} · 3\\sms`) });
        await expect(line).toBeInViewport();
        await expect(page.getByRole("button", { name: copy.header.end_service })).toBeInViewport();
        await expectSound(page);
        await shot("chat");

        await line.click();
        const sheet = page.getByRole("dialog", { name: copy.trace.title });
        await expect(sheet.getByText(copy.trace.understood.rule)).toBeVisible();
        await expect(sheet.getByText(/2027\.1/)).toBeVisible();
        // No meio da transição de entrada o texto ainda está translúcido, e o axe mede isso.
        await sheet.evaluate((element) =>
          Promise.all(element.getAnimations().map((animation) => animation.finished))
        );
        await expectSound(page);
        await shot("bastidores");
        await sheet.getByRole("button", { name: copy.trace.json }).click();
        const record = sheet.getByText(/"request_id"/);
        await expect(record).toBeVisible();
        await expectSound(page);
        await shot("json");

        // Selecionar o texto e soltar o mouse fora do painel não é pedir para fechar.
        const box = (await record.boundingBox())!;
        await page.mouse.move(box.x + 20, box.y + 20);
        await page.mouse.down();
        await page.mouse.move(4, 4);
        await page.mouse.up();
        await expect(sheet).toBeVisible();

        await page.keyboard.press("Escape");
        await expect(sheet).toHaveCount(0);
        await expect(line).toBeFocused();
      });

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
        await testInfo.attach("pagina", {
          body: await page.screenshot({ fullPage: true }),
          contentType: "image/png",
        });
      });
    });
  }
}

test("a linha some com o interruptor, e a escolha sobrevive à recarga", async ({
  page,
  api,
  copy,
  home,
}) => {
  await api.reply("unified/init", api.response({ trace: traceOf(api) }));
  await page.goto(home);
  const toggle = page.getByRole("switch", { name: copy.trace.switch });
  const line = page.getByText(copy.trace.no_model);
  await expect(toggle).toBeChecked();
  await expect(line).toBeVisible();

  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).not.toBeChecked();
  await expect(line).toHaveCount(0);

  await page.reload();
  await expect(toggle).not.toBeChecked();
  await expect(line).toHaveCount(0);
});

test("sem bastidores na resposta, o chat não mostra nem a linha nem o interruptor", async ({
  page,
  copy,
  home,
}) => {
  await page.goto(home);
  await expect(page.getByRole("log")).toContainText("CPF");
  await expect(page.getByRole("switch")).toHaveCount(0);
  await expect(page.getByText(copy.trace.no_model)).toHaveCount(0);
});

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
    await api.reply(path, { detail: "Not found" }, 404);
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

test("um clique duplo abre os bastidores, e um nome sem espaços não estoura o painel", async ({
  page,
  api,
  copy,
  home,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const long = "modelo-de-nome-sem-fim".replaceAll("-", "").repeat(5);
  const llm = { calls: 1, model: long, input_tokens: 9, output_tokens: 9, cost_usd: 0.01 };
  const steps = [{ kind: "llm", label: long, detail: long, ms: 1240, status: "error" } as const];
  await api.reply("unified/init", api.response({ trace: traceOf(api, { llm, steps }) }));
  await page.goto(home);
  await page.getByText(/ · 1 .*model/).dblclick();
  const sheet = page.getByRole("dialog", { name: copy.trace.title });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: copy.trace.json }).click();
  const overflow = await sheet.evaluate((element) =>
    Math.max(...Array.from(element.querySelectorAll("*"), (node) => node.scrollWidth - node.clientWidth))
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("um registro com passos quebrados não derruba a conversa", async ({ page, api, copy, home }) => {
  const steps = [null, { kind: "tool", label: "USD/BRL" }] as unknown as TurnTrace["steps"];
  await api.reply("unified/init", api.response({ trace: traceOf(api, { steps }) }));
  await page.goto(home);
  await page.getByText(copy.trace.no_model).click();
  const sheet = page.getByRole("dialog", { name: copy.trace.title });
  await expect(sheet.getByRole("listitem")).toHaveText(["USD/BRL"]);

  // Um clique que começa e termina fora fecha.
  await page.mouse.click(4, 4);
  await expect(sheet).toHaveCount(0);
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
  await api.on("demo/guard-lab", (route) =>
    route.fulfill({ status: 429, headers: { "Retry-After": "12" }, json: { detail: "slow down" } })
  );
  await page.getByRole("button", { name: copy.lab.check }).click();
  await expect(page.getByRole("status").filter({ hasText: "12" })).toBeVisible();
  await expect(field).toHaveValue("<img src=x onerror=alert(1)>");
  expect(api.callsTo("demo/guard-lab").at(-1)!.body).toEqual({
    scenario_id: "denied",
    rewrite: "<img src=x onerror=alert(1)>",
    locale: api.locale,
  });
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
