import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { Fernanda, PROTOCOL } from "./people.data";

/** A mesa do analista: a mesma visita pede como cliente, decide como banco e volta. */

const REASON = "Cliente antiga, com as contas em dia.";

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
}

test("pedir, trocar de lado, aprovar e voltar, sem recarregar nada", async ({
  page,
  api,
  copy,
  home,
}) => {
  const fernanda = new Fernanda(api);
  await api.reply("unified/demo-login", fernanda.turn());
  await api.reply(
    "unified/chat",
    fernanda.turn({
      message_id: "m2",
      message: fernanda.text.asked,
      decision: fernanda.pending,
      revision: 2,
    })
  );
  await api.reply("unified/session", fernanda.history());
  await api.reply("review/cases", { items: [fernanda.openCase] });

  await page.goto(home);
  await page.getByRole("button", { name: /Fernanda/ }).locator("visible=true").first().click();
  const field = page.getByRole("textbox", { name: copy.composer.label });
  await field.fill("20 mil");
  await field.press("Enter");
  await page.getByRole("link", { name: copy.review.handoff.action }).click();

  await expect(page).toHaveURL(new RegExp(`${home}/review$`));
  await expect(page.getByText(copy.review.banner)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fernanda Costa Ribeiro" })).toBeVisible();
  await expect(page.getByText(fernanda.text.dossier[3][1])).toBeVisible();

  await api.reply(`review/cases/${PROTOCOL}`, fernanda.decided("approved", REASON));
  await api.reply("unified/session", fernanda.history([fernanda.approvedMessage(REASON)]));
  await page.getByRole("textbox", { name: copy.review.decision.reason }).fill(REASON);
  await page.getByRole("button", { name: copy.review.decision.approve }).click();
  await expect(page.getByRole("heading", { name: copy.review.done.approved })).toBeFocused();

  const sent = api.callsTo(`review/cases/${PROTOCOL}`).at(-1)!;
  expect(sent.body).toEqual({ decision: "approve", reason: REASON });
  expect(sent.headers["x-session-id"]).toBe("sessao-de-fernanda");

  await page.getByRole("main").getByRole("link", { name: copy.review.back }).click();
  const log = page.getByRole("log");
  await expect(log.getByText(fernanda.text.approved)).toBeVisible();
  await expect(log).toContainText(REASON);
  // O pedido fechou: não há mais o que decidir, nem por que continuar perguntando.
  await expect(page.getByRole("link", { name: copy.review.handoff.action })).toHaveCount(0);
  expect(api.callsTo("unified/init")).toHaveLength(1);
});

test("recusar com um motivo curto não envia, e acima da alçada só resta recusar", async ({
  page,
  api,
  copy,
  home,
}) => {
  const fernanda = new Fernanda(api);
  await fernanda.resume(page);
  await api.reply(`review/cases/${PROTOCOL}`, { detail: { code: "above_authority" } }, 409);
  await page.goto(`${home}/review`);

  const reason = page.getByRole("textbox", { name: copy.review.decision.reason });
  const approve = page.getByRole("button", { name: copy.review.decision.approve });
  await reason.fill("sim");
  await approve.click();
  await expect(reason).toBeFocused();
  expect(api.callsTo(`review/cases/${PROTOCOL}`)).toHaveLength(0);

  await reason.fill(REASON);
  await approve.click();
  await expect(page.getByText(copy.review.decision.above_authority)).toBeVisible();
  await expect(approve).toBeDisabled();
  await expect(page.getByRole("button", { name: copy.review.decision.reject })).toBeEnabled();
});

test("um caso decidido em outra aba avisa, em vez de decidir duas vezes", async ({
  page,
  api,
  copy,
  home,
}) => {
  await new Fernanda(api).resume(page);
  await api.reply(`review/cases/${PROTOCOL}`, { detail: { code: "already_decided" } }, 409);
  await page.goto(`${home}/review`);
  await page.getByRole("textbox", { name: copy.review.decision.reason }).fill(REASON);
  await page.getByRole("button", { name: copy.review.decision.reject }).click();
  await expect(page.getByText(copy.review.decision.already_decided)).toBeVisible();
  await expect(page.getByRole("button", { name: copy.review.decision.approve })).toHaveCount(0);
});

test("com a fila vazia, um clique entra como a persona certa e faz o pedido", async ({
  page,
  api,
  copy,
  home,
}) => {
  const fernanda = new Fernanda(api);
  const people = api.personas();
  people.personas[2].goal_code = "review";
  await api.reply("demo/personas", people);
  await api.reply("unified/demo-login", fernanda.turn());
  await page.goto(`${home}/review`);
  await expect(page.getByRole("heading", { name: copy.review.empty.title })).toBeVisible();

  await page
    .getByRole("button", { name: copy.review.empty.start.replace("{name}", "Fernanda") })
    .click();
  await expect(page).toHaveURL(new RegExp(`${home}$`));
  await expect(page.getByRole("log")).toContainText(copy.review.empty.request);
  expect(api.callsTo("unified/demo-login")[0].body).toMatchObject({ persona_id: "persona-2" });
  expect(api.callsTo("unified/chat")[0].body).toMatchObject({
    session_id: "sessao-de-fernanda",
    message: copy.review.empty.request,
  });
});

test("fora do modo demo a mesa está fechada, e uma falha deixa tentar de novo", async ({
  page,
  api,
  copy,
  home,
}) => {
  await new Fernanda(api).resume(page);
  await api.reply("review/cases", {}, 503);
  await page.goto(`${home}/review`);
  const retry = page.getByRole("button", { name: copy.conversation.try_again });
  await expect(retry).toBeVisible();
  await api.reply("review/cases", { detail: "Not Found" }, 404);
  await retry.click();
  await expect(page.getByRole("heading", { name: copy.review.unavailable.title })).toBeVisible();
});

test("trocar de idioma na mesa mantém o caso na tela", async ({ page, api, home }) => {
  await new Fernanda(api).resume(page);
  await page.goto(`${home}/review`);
  await expect(page.getByRole("heading", { name: "Fernanda Costa Ribeiro" })).toBeVisible();
  const other = home === "/en" ? "/pt" : "/en";
  await page.getByRole("banner").getByRole("link", { name: home === "/en" ? /^PT/ : /^EN/ }).click();
  await expect(page).toHaveURL(new RegExp(`${other}/review$`));
  await expect(page.getByRole("heading", { name: "Fernanda Costa Ribeiro" })).toBeVisible();
  expect(api.callsTo("unified/init")).toHaveLength(0);
});

for (const width of [320, 375, 768, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`${width} px, ${colorScheme}`, () => {
      test.use({ viewport: { width, height: 800 }, colorScheme });

      test("a mesa não corta, não rola para o lado e passa no axe", async ({
        page,
        api,
        copy,
        home,
      }) => {
        const fernanda = new Fernanda(api);
        await fernanda.resume(page);
        await page.goto(`${home}/review`);
        const approve = page.getByRole("button", { name: copy.review.decision.approve });
        await approve.click();
        await expect(
          page.getByText(copy.review.decision.reason_short.replace("{min}", "10"))
        ).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(overflow).toBe(0);
        await expectAccessible(page);

        await api.reply(`review/cases/${PROTOCOL}`, fernanda.decided("denied", REASON));
        await page.getByRole("textbox", { name: copy.review.decision.reason }).fill(REASON);
        await page.getByRole("button", { name: copy.review.decision.reject }).click();
        await expect(page.getByRole("heading", { name: copy.review.done.rejected })).toBeVisible();
        await expectAccessible(page);
      });
    });
  }
}
