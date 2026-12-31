import type { Page } from "@playwright/test";
import { SCENARIOS, SCENE_IDS, type SceneId } from "../src/lib/scenarios";
import { decision, proposal, turnTrace } from "../src/test/builders";
import { expectSound } from "./checks";
import { expect, gate, onSafari, SAFARI, test, type MockApi } from "./fixtures";

/** A primeira tela: escolher um roteiro, com o servidor acordado, dormindo ou fora do ar. */

const PROPOSAL = proposal({ current: 8000, proposed: 20000, expected_outcome: "pending_review" });

/** Segura a abertura da sessão, como o servidor gratuito faz enquanto acorda. */
async function asleep(api: MockApi) {
  const server = gate();
  await api.on("unified/init", async (route) => {
    await server.opened;
    // A página pode já ter desistido desta chamada e feito outra.
    await route.fulfill({ json: api.response() }).catch(() => {});
  });
  return server;
}

const scenes = (page: Page, copy: { entry: { scenes: string } }) =>
  page.getByRole("list", { name: copy.entry.scenes });

test("um roteiro escolhido com o servidor dormindo começa sozinho quando ele acorda", SAFARI, async ({
  page,
  api,
  copy,
  home,
}) => {
  const server = await asleep(api);
  await page.clock.install();
  await page.goto(home);
  await page.clock.runFor(5_000);

  await scenes(page, copy)
    .getByRole("link", { name: copy.entry.scene.denial.title })
    .click();
  await expect(scenes(page, copy)).toContainText(copy.entry.queued);
  await expect(page.getByText(copy.entry.wake.text)).toContainText(copy.entry.wake.queued);

  await page.clock.runFor(30_000);
  await expect(page.getByText(copy.entry.wake.elapsed.replace("{seconds}", "35"))).toBeVisible();
  expect(api.callsTo("unified/demo-login")).toHaveLength(0);

  server.open();
  await expect(page.getByRole("log")).toContainText("Maria Helena Santos (");
  expect(api.callsTo("unified/demo-login").map((call) => call.body)).toEqual([
    { session_id: "sessao-de-teste", persona_id: "52998224725", locale: api.locale, country: "BR" },
  ]);
  // Nada anda sozinho além da entrada.
  expect(api.callsTo("unified/chat")).toHaveLength(0);
});

test("um servidor que responde 503 enquanto acorda não vira erro na tela", async ({
  page,
  api,
  copy,
  home,
}) => {
  await api.reply("unified/init", {}, 503);
  await page.clock.install();
  await page.goto(`${home}?scene=denial`);
  await expect.poll(() => api.callsTo("unified/init").length).toBe(1);
  for (let calls = 2; calls <= 6; calls++) {
    await page.clock.runFor(4_500);
    await expect.poll(() => api.callsTo("unified/init").length).toBeGreaterThanOrEqual(calls);
  }
  await expect(page.getByText(copy.entry.wake.text)).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: copy.errors.init })).toHaveCount(0);

  await api.reply("unified/init", api.response());
  await page.clock.runFor(4_500);
  await expect(page.getByRole("log")).toContainText("Maria Helena Santos (");
});

test("recarregar a tela inicial não a troca por uma espera", async ({ page, api, copy, home }) => {
  await page.goto(home);
  await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeEnabled();
  const server = await asleep(api);
  await page.reload();
  await expect(page.getByText(copy.entry.explore.waiting).first()).toBeAttached();
  await expect(scenes(page, copy)).toBeVisible();
  server.open();
});

test("sem a sessão aberta, a tela não mostra clientes que não daria para usar", async ({
  page,
  api,
  copy,
  home,
}) => {
  await api.reply("unified/init", {}, 500);
  await page.clock.install();
  const answered = page.waitForResponse("**/api/demo/personas*");
  await page.goto(home);
  await answered;
  const maria = page.getByRole("button", { name: /Maria Helena Santos/ });
  await expect(page.getByText(copy.entry.explore.waiting).locator("visible=true")).toBeVisible();
  await expect(maria).toHaveCount(0);

  // A abertura falhou de vez: a lista que chegou não serve para nada, e a tela diz isso.
  const missing = page.getByText(copy.entry.explore.missing).locator("visible=true");
  await expect(async () => {
    await page.clock.runFor(3_000);
    await expect(missing).toBeVisible({ timeout: 250 });
  }).toPass();
  await expect(maria).toHaveCount(0);
});

test("o que se escreve antes de o app carregar fica no campo, e nunca vai para o endereço", SAFARI, async ({
  page,
  api,
  copy,
  home,
}) => {
  const app = gate();
  await page.route("**/_next/static/**/*.js", async (route) => {
    await app.opened;
    await route.continue().catch(() => {});
  });
  await page.goto(home, { waitUntil: "commit" });
  const field = page.getByRole("textbox", { name: copy.composer.label });
  const send = page.getByRole("button", { name: copy.composer.send, exact: true });
  await field.fill("quero 10 mil");
  // À vista, para ninguém achar que a tela quebrou, e desativado, para o clique não prometer nada.
  await expect(send).toBeVisible();
  await expect(send).toBeDisabled();
  await field.press("Enter");
  await page.waitForTimeout(300);
  expect(new URL(page.url()).search).toBe("");

  app.open();
  await expect(send).toBeEnabled();
  await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeEnabled();
  await expect(field).toHaveValue("quero 10 mil");
  await field.press("Enter");
  await expect.poll(() => api.callsTo("unified/chat").length).toBe(1);
  expect(api.callsTo("unified/chat")[0].body).toMatchObject({ message: "quero 10 mil" });
});

test("um roteiro clicado antes de o app carregar não se perde: o endereço dele o começa", SAFARI, async ({
  page,
  api,
  copy,
  home,
}) => {
  const app = gate();
  await page.route("**/_next/static/**/*.js", async (route) => {
    await app.opened;
    await route.continue().catch(() => {});
  });
  await page.goto(home, { waitUntil: "commit" });
  await page.getByRole("textbox", { name: copy.composer.label }).fill("quero 10 mil");
  await scenes(page, copy)
    .getByRole("link", { name: copy.entry.scene.denial.title })
    .click({ noWaitAfter: true });
  // O que está escrito no campo não viaja junto.
  await page.waitForURL(`**${home}?scene=denial`, { waitUntil: "commit" });

  app.open();
  await expect(page.getByRole("region", { name: copy.entry.guide.region })).toBeVisible();
  expect(api.callsTo("unified/demo-login").map((call) => call.body.persona_id)).toEqual([
    "52998224725",
  ]);
  await expect.poll(() => new URL(page.url()).search).toBe("");
});

test("recarregar uma conversa não mostra a tela inicial nem por um instante", SAFARI, async ({
  page,
  api,
  copy,
  home,
}) => {
  await page.goto(home);
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await expect(page.getByRole("banner")).toContainText("Maria");

  // Sem o JavaScript do app, o que sobra na tela é o HTML pronto, que traz a tela inicial.
  const app = gate();
  await page.route("**/_next/static/**/*.js", async (route) => {
    await app.opened;
    await route.continue().catch(() => {});
  });
  const saved = api.snapshot([{ role: "assistant", content: api.replies.signedIn }]);
  await api.reply("unified/session", saved);
  await page.reload({ waitUntil: "commit" });
  const title = page.getByRole("heading", { name: copy.entry.title, includeHidden: true });
  await expect(title).toBeAttached();
  await expect(title).toBeHidden();

  app.open();
  await expect(page.getByRole("log")).toContainText("Maria Helena Santos (");
});

test("entrar como outro cliente tira do endereço o roteiro que falhou", async ({
  page,
  api,
  copy,
  home,
}) => {
  await api.reply("unified/demo-login", {}, 500);
  await page.goto(`${home}?scene=denial`);
  await expect(page.getByRole("alert").filter({ hasText: copy.errors.unavailable })).toBeVisible();

  await api.reply("unified/demo-login", api.signedIn());
  await page.getByRole("button", { name: /Patricia/ }).click();
  await expect(page.getByRole("banner")).toContainText("Maria");
  // Com ele lá, recarregar entraria como a Maria do roteiro e apagaria esta conversa.
  await expect(page).toHaveURL(new RegExp(`${home}$`));
});

test("trocar de idioma durante a espera não perde a escolha", async ({ page, api, copy, home }) => {
  const server = await asleep(api);
  const other =
    home === "/en"
      ? { link: /^PT/, path: "/pt", locale: "pt-BR", first: "quero aumentar meu limite para 15 mil" }
      : { link: /^EN/, path: "/en", locale: "en", first: "I want to raise my limit to 15 thousand" };
  await page.goto(home);
  await scenes(page, copy)
    .getByRole("link", { name: copy.entry.scene.denial.title })
    .click();
  await page.getByRole("banner").getByRole("link", { name: other.link }).click();
  await expect(page).toHaveURL(new RegExp(`${other.path}$`));

  server.open();
  await page.getByRole("button", { name: other.first }).click();
  await expect.poll(() => api.callsTo("unified/chat").length).toBe(1);
  expect(api.callsTo("unified/chat")[0].body).toMatchObject({
    message: other.first,
    locale: other.locale,
  });
});

test("trocar de idioma no meio do roteiro continua do mesmo passo", async ({
  page,
  api,
  copy,
  home,
}) => {
  const other =
    home === "/en"
      ? { link: /^PT/, next: "por que foi negado?" }
      : { link: /^EN/, next: "why was it denied?" };
  await page.goto(`${home}?scene=denial`);
  const next = page.getByRole("button", { name: /“/ });
  await next.click();
  await expect(page.getByText(copy.entry.guide.note.denial_why)).toBeVisible();
  await page.getByRole("banner").getByRole("link", { name: other.link }).click();

  await expect(next).toContainText(other.next);
  await next.click();
  await expect.poll(() => api.callsTo("unified/chat").at(-1)?.body.message).toBe(other.next);
  expect(api.callsTo("unified/demo-login")).toHaveLength(1);
});

test("recarregar no meio do roteiro continua do mesmo passo", SAFARI, async ({
  page,
  api,
  copy,
  home,
}) => {
  await page.goto(`${home}?scene=denial`);
  const next = page.getByRole("button", { name: /“/ });
  await next.click();
  await expect(page.getByText(copy.entry.guide.note.denial_why)).toBeVisible();

  const [{ body }] = api.callsTo("unified/chat");
  const history = [
    { id: body.client_message_id as string, role: "user" as const, content: body.message as string },
    { id: "m2", role: "assistant" as const, content: api.replies.signedIn },
  ];
  await api.reply("unified/session", api.snapshot(history));
  await page.reload();
  await expect(page.getByText(copy.entry.guide.note.denial_why)).toBeVisible();
  await expect(next).toBeEnabled();
  expect(api.callsTo("unified/demo-login")).toHaveLength(1);

  await page.getByRole("button", { name: copy.entry.guide.leave }).click();
  expect(await page.evaluate(() => sessionStorage.getItem("chat_scene"))).toBeNull();
});

test("se o servidor não acorda, a página continua útil e a escolha espera", async ({
  page,
  api,
  copy,
  home,
}) => {
  let awake = false;
  await api.on("unified/init", (route) =>
    awake ? route.fulfill({ json: api.response() }) : route.fulfill({ status: 500, json: {} })
  );
  await page.clock.install();
  await page.goto(home);
  await scenes(page, copy)
    .getByRole("link", { name: copy.entry.scene.denial.title })
    .click();

  const alert = page.getByRole("alert").filter({ hasText: copy.errors.init });
  await expect(async () => {
    await page.clock.runFor(3_000);
    await expect(alert).toBeVisible({ timeout: 250 });
  }).toPass();
  await expect(alert.getByRole("link")).toHaveCount(2);
  await expect(scenes(page, copy).getByRole("listitem")).toHaveCount(4);

  awake = true;
  await alert.getByRole("button").click();
  await expect(page.getByRole("log")).toContainText("Maria Helena Santos (");
});

test("se a lista de clientes não carrega, dá para tentar de novo", async ({ page, api, copy, home }) => {
  await api.reply("demo/personas", {}, 500);
  await page.clock.install();
  await page.goto(home);
  const alert = page.getByRole("alert").filter({ hasText: copy.entry.explore.missing });
  await expect(async () => {
    await page.clock.runFor(3_000);
    await expect(alert).toBeVisible({ timeout: 250 });
  }).toPass();
  await expect(page.getByRole("textbox", { name: copy.composer.label })).toBeEditable();

  await api.reply("demo/personas", api.personas());
  await alert.getByRole("button").click();
  await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeVisible();
});

test.describe("em um celular", SAFARI, () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test("os roteiros vêm antes do campo, que fica no fim da página", async ({ page, copy, home }) => {
    await page.goto(home);
    await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeEnabled();
    // O primeiro roteiro aparece inteiro, com o botão dele, sem rolar.
    const start = scenes(page, copy).getByRole("link", { name: copy.entry.scene.denial.title });
    await expect(start).toBeInViewport({ ratio: 1 });
    const field = page.getByRole("textbox", { name: copy.composer.label });
    await expect(field).not.toBeInViewport();
    await field.scrollIntoViewIfNeeded();
    await expect(field).toBeInViewport({ ratio: 1 });
    // Criar a conta de teste fica junto dos clientes, e não de novo ao lado do campo.
    await expect(page.getByRole("button", { name: copy.persona.create_account })).toHaveCount(1);
    await expect(page.getByRole("button", { name: copy.chips.create_account.label })).toHaveCount(0);
  });

  const START: Record<SceneId, RegExp> = { denial: /Maria/, review: /Fernanda/, cost: /Camila/ };

  for (const id of SCENE_IDS) {
    test(`o link ?scene=${id} vai até o fim`, async ({ page, api, copy, home }) => {
      const answers = {
        denial: [api.signedIn({ decision: decision() }), api.signedIn()],
        review: [api.signedIn({ proposed_action: PROPOSAL, expects: "yes_no" })],
        cost: [api.signedIn(), api.signedIn(), api.signedIn()],
      }[id];
      await api.on("unified/chat", (route) => route.fulfill({ json: answers.shift() }));
      await api.reply(
        "unified/actions/acao-1",
        api.signedIn({ decision: decision({ outcome: "pending_review", can_request_review: false }) })
      );

      await page.goto(`${home}?scene=${id}`);
      const guide = page.getByRole("region", { name: copy.entry.guide.region });
      await expect(guide).toBeVisible();
      // Recarregar continua a conversa, em vez de começar o roteiro de novo.
      await expect(page).toHaveURL(new RegExp(`${home}$`));
      const people = api.personas().personas;
      const login = api.callsTo("unified/demo-login")[0].body;
      expect(people.find((person) => person.id === login.persona_id)?.nome).toMatch(START[id]);

      const sent: string[] = [];
      for (const step of SCENARIOS.BR[id].steps) {
        if (step.kind === "message") {
          sent.push(step.text[api.locale]);
          await guide.getByRole("button", { name: step.text[api.locale] }).click();
        } else if (step.kind === "confirm") {
          await page.getByRole("button", { name: copy.credit.confirm.confirm }).first().click();
        } else {
          await expect(guide.getByRole("link")).toHaveAttribute("href", `${home}${step.path}`);
        }
      }
      expect(api.callsTo("unified/chat").map((call) => call.body.message)).toEqual(sent);

      if (id !== "review") {
        await expect(guide).toContainText(copy.entry.guide.finished);
        await guide.getByRole("button", { name: copy.entry.guide.another }).click();
        await expect(page.getByRole("heading", { name: copy.entry.title })).toBeVisible();
      }
    });
  }

  test("o autor e o código estão logo abaixo da introdução, antes dos roteiros", async ({
    page,
    home,
  }) => {
    await page.goto(home);
    const links = page.getByRole("main").getByRole("link");
    const hrefs = await links.evaluateAll((all) => all.map((link) => link.getAttribute("href")));
    expect(hrefs).toEqual([
      "https://github.com/PatrickEN-dev",
      "https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end",
      "https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end",
      `${home}?scene=denial`,
      `${home}?scene=review`,
      `${home}/how-it-works#lab`,
      `${home}?scene=cost`,
    ]);
  });
});

test("o roteiro do custo termina abrindo os bastidores da última resposta", async ({
  page,
  api,
  copy,
  home,
}) => {
  // Quem desligou a linha antes ainda a vê neste roteiro, que é sobre ela.
  await page.addInitScript(() => localStorage.setItem("behind_the_scenes", "off"));
  const trace = turnTrace({ locale: api.locale, decided_by: "model", total_ms: 840 });
  trace.llm = { calls: 1, model: "modelo", input_tokens: 40, output_tokens: 9, cost_usd: 0.0002 };
  await api.reply("unified/chat", api.signedIn({ trace }));
  await page.goto(`${home}?scene=cost`);
  const guide = page.getByRole("region", { name: copy.entry.guide.region });
  for (const step of SCENARIOS.BR.cost.steps) {
    if (step.kind !== "message") continue;
    await guide.getByRole("button", { name: step.text[api.locale] }).click();
  }
  await expect(page.getByText(/840\sms/)).toHaveCount(3);

  const opener = guide.getByRole("button", { name: copy.entry.guide.open_trace });
  await opener.click();
  const panel = page.getByRole("dialog", { name: copy.trace.title });
  await expect(panel).toContainText(copy.trace.understood.model);
  await expectSound(page);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("um roteiro desconhecido no endereço só mostra a tela inicial", async ({ page, api, copy, home }) => {
  await page.goto(`${home}?scene=toString`);
  await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeEnabled();
  await expect(page.getByRole("heading", { name: copy.entry.title })).toBeVisible();
  expect(api.callsTo("unified/demo-login")).toHaveLength(0);
});

test("a raiz leva o roteiro junto ao escolher o idioma", async ({ page, copy, home }) => {
  await page.goto("/?scene=denial");
  await expect(page.getByRole("region", { name: copy.entry.guide.region })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${home}$`));
});

test("com o teclado, os roteiros vêm antes do campo, e ninguém puxa o foco", SAFARI, async ({
  page,
  copy,
  home,
}) => {
  await page.goto(home);
  await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeEnabled();
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");

  const row = scenes(page, copy).getByRole("link").first();
  await row.focus();
  await page.keyboard.press("Enter");
  const next = page
    .getByRole("region", { name: copy.entry.guide.region })
    .getByRole("button", { name: /“/ });
  // A linha escolhida some, e o foco segue para o primeiro passo.
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");
  // O mesmo botão vira o próximo passo: dá para seguir o roteiro só com Enter.
  await expect(page.getByText(copy.entry.guide.note.denial_why)).toBeVisible();
  await expect(next).toBeFocused();
});

for (const width of [320, 375, 768, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`${width} px, ${colorScheme}`, onSafari(width, colorScheme), () => {
      test.use({ viewport: { width, height: 800 }, colorScheme });

      test("a espera e o roteiro cabem na tela e passam no axe", async ({ page, api, copy, home }) => {
        const server = await asleep(api);
        await page.clock.install();
        await page.goto(home);
        await scenes(page, copy)
          .getByRole("link", { name: copy.entry.scene.denial.title })
          .click();
        await page.clock.runFor(6_000);
        await expect(page.getByText(copy.entry.wake.text)).toBeInViewport({ ratio: 1 });
        await expectSound(page);

        server.open();
        const guide = page.getByRole("region", { name: copy.entry.guide.region });
        await expect(guide).toBeInViewport({ ratio: 1 });
        await expect(page.getByRole("button", { name: copy.header.end_service })).toBeInViewport({
          ratio: 1,
        });
        await expectSound(page);
      });
    });
  }
}
