import type { Page } from "@playwright/test";
import { SCENARIOS, SCENE_IDS, type SceneId } from "../src/lib/scenarios";
import { OLD_API, decision, persona, proposal } from "../src/test/builders";
import type {
  ChatResponse,
  Country,
  Decision,
  DemoPersona,
  DemoPersonasResponse,
  ReviewCase,
} from "../src/types/api";
import { expectSound } from "./checks";
import { expect, test, type MockApi } from "./fixtures";

/**
 * A conta nos Estados Unidos: dólares, Customer ID e os clientes de lá. É o único arquivo que abre o
 * site como um visitante novo, em que /en começa americano. Os outros já chegam com o Brasil escolhido.
 */

test.use({ freshVisitor: true });

const US = { country: "US", currency: "USD" } as const;

const american = (overrides: Partial<DemoPersona>): DemoPersona => {
  const id = overrides.id!;
  const typed = `${id.slice(0, 2)}-${id.slice(2, 6)}-${id.slice(6)}`;
  return persona({
    ...US,
    cpf: id,
    cpf_formatado: typed,
    document: id,
    document_formatted: typed,
    perfil: "",
    ...overrides,
  });
};

const AMERICANS = [
  american({
    id: "AG31607427",
    nome: "Denise Walker",
    primeiro_nome: "Denise",
    score: 316,
    limite_atual: 300,
    max_limit_for_score: 500,
    goal_code: "denied",
  }),
  american({
    id: "AG50511773",
    nome: "Luis Ortega",
    primeiro_nome: "Luis",
    score: 552,
    limite_atual: 1500,
    max_limit_for_score: 3000,
    goal_code: "approved",
  }),
  american({
    id: "AG72084312",
    nome: "Grace Okafor",
    primeiro_nome: "Grace",
    score: 722,
    limite_atual: 6000,
    max_limit_for_score: 10000,
    goal_code: "review",
  }),
];

const DENIED: Partial<Decision> = {
  ...US,
  requested: 5000,
  limit_before: 300,
  limit_after: 300,
  ceiling: 500,
  reasons: [{ code: "ABOVE_CEILING", text: "The amount is above the $500.00 ceiling for your score." }],
  counterfactuals: [],
};

const PENDING: Partial<Decision> = {
  ...US,
  outcome: "pending_review",
  requested: 12000,
  limit_before: 6000,
  limit_after: 6000,
  score_before: 722,
  score_after: 722,
  ceiling: 10000,
  review_limit: 15000,
  can_request_review: false,
  reasons: [{ code: "ABOVE_CEILING", text: "The amount is above the $10,000.00 ceiling." }],
  counterfactuals: [],
};

/** Uma API que conhece países: a sessão e a lista nascem no que foi pedido. */
async function withCountries(api: MockApi) {
  const brazilians = api.personas();
  const aviso = "Demo with made-up data. Never type your Social Security number here.";
  const people = (country: Country): DemoPersonasResponse =>
    country === "US"
      ? { ...brazilians, aviso, personas: AMERICANS }
      : brazilians;
  const monthFirst = api.locale === "en" ? "mdy" : "dmy";
  await api.on("unified/init", (route) => {
    const { country } = route.request().postDataJSON() as { country: Country };
    const american = country === "US";
    return route.fulfill({
      json: api.response({
        ...(american && { ...US, date_order: monthFirst, expects: "customer_id" }),
      }),
    });
  });
  await api.on("demo/personas", (route) => {
    const country = new URL(route.request().url()).searchParams.get("country") as Country;
    return route.fulfill({ json: people(country) });
  });
  const signedIn = (overrides: Partial<ChatResponse> = {}) =>
    api.signedIn({ ...US, date_order: monthFirst, message: "You're signed in.", ...overrides });
  await api.reply("unified/demo-login", signedIn());
  return { signedIn };
}

/** O endereço que abre nos Estados Unidos: em inglês é o de sempre, e em português ele é pedido. */
const inTheUs = (home: string, scene?: SceneId) => {
  const query = new URLSearchParams({
    ...(home === "/pt" && { country: "US" }),
    ...(scene && { scene }),
  });
  return `${home}?${query}`;
};

const visible = (page: Page, name: RegExp) =>
  page.getByRole("button", { name }).locator("visible=true");

for (const width of [375, 1280]) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("antes de alguém entrar, nada na tela é do Brasil", async ({ page, api, copy, home }) => {
      await withCountries(api);
      await page.goto(inTheUs(home));
      await expect(visible(page, /Denise Walker/)).toBeEnabled();
      const text = await page.locator("body").innerText();
      expect(text).not.toMatch(/CPF|R\$|reais|\bCLT\b|\bMEI\b|Maria|Fernanda|Camila/);
      // O nome do campo está à vista, acima dele, e por isso não há texto dentro.
      const field = page.getByRole("textbox", { name: copy.composer.field.customer_id });
      await expect(field).not.toHaveAttribute("placeholder");
      await expectSound(page);
    });

    for (const id of SCENE_IDS) {
      test(`o roteiro ${id} vai até o fim com cliques`, async ({ page, api, copy, home }) => {
        const { signedIn } = await withCountries(api);
        const answers = {
          denial: [signedIn({ decision: decision(DENIED) }), signedIn()],
          review: [
            signedIn({
              proposed_action: proposal({
                ...US,
                current: 6000,
                proposed: 12000,
                expected_outcome: "pending_review",
              }),
              expects: "yes_no",
            }),
          ],
          cost: [signedIn(), signedIn(), signedIn()],
        }[id];
        await api.on("unified/chat", (route) => route.fulfill({ json: answers.shift() }));
        await api.reply("unified/actions/acao-1", signedIn({ decision: decision(PENDING) }));
        const item: ReviewCase = {
          ...decision(PENDING),
          customer_name: "Grace Okafor",
          dossier: [{ label: "Amount requested", value: "$12,000.00" }],
        };
        await api.reply("review/cases", { items: [item] });

        await page.goto(inTheUs(home, id));
        const guide = page.getByRole("region", { name: copy.entry.guide.region });
        const { persona: who, steps } = SCENARIOS.US[id];
        for (const step of steps) {
          if (step.kind === "message") {
            await guide.getByRole("button", { name: step.text[api.locale] }).click();
          } else if (step.kind === "confirm") {
            await page.getByRole("button", { name: copy.credit.confirm.confirm }).first().click();
          } else {
            await guide.getByRole("link").click();
          }
        }

        const [login] = api.callsTo("unified/demo-login");
        expect(AMERICANS.find(({ id }) => id === login.body.persona_id)?.primeiro_nome).toBe(
          who.first_name
        );
        if (id === "review") {
          const main = page.getByRole("main");
          await expect(main.getByRole("heading", { name: "Grace Okafor" })).toBeVisible();
          await expect(main).toContainText(home === "/en" ? "$6,000.00" : /US\$\s6\.000,00/);
          await expect(main).not.toContainText("R$");
        } else {
          await expect(guide).toContainText(copy.entry.guide.finished);
        }
        await expectSound(page);
      });
    }

    test("o controle troca os clientes, a moeda e a conversa, e a escolha fica na aba", async ({
      page,
      api,
      copy,
      home,
    }) => {
      await withCountries(api);
      await page.goto(inTheUs(home));
      const control = page
        .getByRole("group", { name: copy.entry.country.label })
        .locator("visible=true");
      const brazil = control.getByRole("button", { name: copy.entry.country.BR });
      await expect(brazil).toHaveAttribute("aria-pressed", "false");
      await brazil.scrollIntoViewIfNeeded();
      const before = (await brazil.boundingBox())!;

      await brazil.click();
      await expect(visible(page, /Maria Helena Santos/)).toBeEnabled();
      // A tabela não repete a moeda: quem a diz é o texto acima dela.
      await expect(page.getByText(copy.entry.explore.text).locator("visible=true")).toBeVisible();
      await expect(page.getByRole("button", { name: /Denise/ })).toHaveCount(0);
      await expect(brazil).toHaveAttribute("aria-pressed", "true");
      await expect(brazil).toBeFocused();
      // O botão não foge do ponteiro enquanto a outra lista chega.
      expect((await brazil.boundingBox())!.y).toBeCloseTo(before.y, 0);
      expect(api.callsTo("unified/init").map(({ body }) => body.country)).toEqual(["US", "BR"]);
      // Ninguém disse nada, então não há de quem se despedir.
      expect(api.callsTo("unified/chat")).toHaveLength(0);

      await page.reload();
      await expect(visible(page, /Maria Helena Santos/)).toBeEnabled();
    });
  });
}

test("com uma API que não conhece países, tudo é do Brasil e não há o que escolher", async ({
  page,
  api,
  copy,
  home,
}) => {
  const list = api.personas();
  await api.reply("unified/init", api.response(OLD_API));
  await api.reply("demo/personas", {
    ...list,
    personas: list.personas.map((each) => ({ ...each, ...OLD_API })),
  });
  await page.goto(home);
  await expect(visible(page, /Maria Helena Santos/)).toBeEnabled();
  await expect(page.getByText(copy.entry.explore.text).locator("visible=true")).toBeVisible();
  await expect(page.getByRole("list", { name: copy.entry.scenes })).toContainText("R$");
  await expect(page.getByRole("group", { name: copy.entry.country.label })).toHaveCount(0);
  await expect(page.getByRole("list", { name: copy.entry.scenes })).toContainText("Maria");
  await expect(page.getByRole("list", { name: copy.entry.scenes })).not.toContainText("Denise");
});
