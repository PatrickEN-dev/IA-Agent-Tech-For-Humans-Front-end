import { REVIEW_REQUEST } from "../src/lib/scenarios";
import { REAL } from "../src/test/realAnswers";
import { expectAccessible, expectNoSidewaysScroll, expectSound } from "./checks";
import { expect, test } from "./fixtures";
import { Fernanda, FULL_NAME, PROTOCOL } from "./people.data";

/** A mesa do analista: a mesma visita pede como cliente, decide como banco e volta. */

const REASON = "Cliente antiga, com as contas em dia.";

test("recusar com um motivo curto não envia, e acima da alçada só resta recusar", async ({
  page,
  api,
  copy,
  home,
}) => {
  const fernanda = new Fernanda(api);
  await fernanda.resume(page);
  await api.refuse(`review/cases/${PROTOCOL}`, "above_authority");
  await page.goto(`${home}/review`);

  const reason = page.getByRole("textbox", { name: copy.review.decision.reason });
  const approve = page.getByRole("button", { name: copy.review.decision.approve });
  await reason.fill("sim");
  await approve.click();
  await expect(reason).toBeFocused();
  expect(api.callsTo(`review/cases/${PROTOCOL}`)).toHaveLength(0);

  await reason.fill(REASON);
  await approve.click();
  await expect(page.getByText(REAL.error.above_authority.body.detail.message)).toBeVisible();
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
  await api.refuse(`review/cases/${PROTOCOL}`, "already_decided");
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
  await api.reply("unified/demo-login", fernanda.turn());
  await page.goto(`${home}/review`);
  await expect(page.getByRole("heading", { name: copy.review.empty.title })).toBeVisible();

  await page
    .getByRole("button", { name: copy.review.empty.start.replace("{name}", "Fernanda") })
    .click();
  await expect(page).toHaveURL(new RegExp(`${home}$`));
  await expect(page.getByRole("log")).toContainText(REVIEW_REQUEST.BR.text[api.locale]);
  expect(api.callsTo("unified/demo-login")[0].body).toMatchObject({ persona_id: "52685955631" });
  expect(api.callsTo("unified/chat")[0].body).toMatchObject({
    session_id: "sessao-de-fernanda",
    message: REVIEW_REQUEST.BR.text[api.locale],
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
  await retry.focus();
  await api.notOffered("review/cases");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: copy.review.unavailable.title })).toBeVisible();
  // O botão some, e o próximo Tab segue daqui, e não do topo da página.
  await expect(page.getByRole("main")).toBeFocused();
});

test("se a sessão acabou, diz isso e oferece uma nova, em vez de dizer que a mesa fechou", async ({
  page,
  api,
  copy,
  home,
}) => {
  await new Fernanda(api).resume(page);
  await page.goto(home);
  const handoff = page.getByRole("link", { name: copy.credit.decision.decide });
  await expect(handoff).toBeVisible();
  await api.refuse("unified/session", "session_not_found");
  await api.refuse("review/cases", "session_not_found");
  await handoff.click();
  await expect(page.getByText(copy.errors.session_ended)).toBeVisible();
  await expect(page.getByText(copy.review.unavailable.title)).toHaveCount(0);
  await page.getByRole("button", { name: copy.end.start_over }).click();
  await expect(page.getByRole("heading", { name: copy.review.empty.title })).toBeVisible();
});

test("uma falha ao enviar guarda o motivo e o foco, e a conversa é consultada mesmo assim", async ({
  page,
  api,
  copy,
  home,
}) => {
  await new Fernanda(api).resume(page);
  await api.reply(`review/cases/${PROTOCOL}`, {}, 503);
  await page.goto(`${home}/review`);
  const reason = page.getByRole("textbox", { name: copy.review.decision.reason });
  const reject = page.getByRole("button", { name: copy.review.decision.reject });
  await reason.fill(REASON);
  const asked = api.callsTo("unified/session").length;
  await reject.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(copy.errors.starting)).toBeVisible();
  await expect(reason).toHaveValue(REASON);
  await expect(reject).toBeFocused();
  // A decisão pode ter sido gravada e só a resposta ter se perdido.
  expect(api.callsTo("unified/session").length).toBeGreaterThan(asked);
});

test("trocar de idioma na mesa mantém o caso e o motivo já escrito", async ({
  page,
  api,
  home,
}) => {
  await new Fernanda(api).resume(page);
  await page.goto(`${home}/review`);
  await expect(page.getByRole("heading", { name: FULL_NAME })).toBeVisible();
  await page.getByRole("textbox").fill(REASON);
  const other = home === "/en" ? "/pt" : "/en";
  await page.getByRole("banner").getByRole("link", { name: home === "/en" ? /^PT/ : /^EN/ }).click();
  await expect(page).toHaveURL(new RegExp(`${other}/review$`));
  await expect(page.getByRole("heading", { name: FULL_NAME })).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveValue(REASON);
  expect(api.callsTo("unified/init")).toHaveLength(0);
});

for (const width of [320, 768]) {
  test.describe(`${width} px, no pior caso`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("nome sem espaços, valores enormes e um motivo longo do cliente cabem", async ({
      page,
      api,
      home,
    }) => {
      const fernanda = new Fernanda(api);
      await fernanda.resume(page);
      const written = "Preciso do valor para a reforma da loja. ".repeat(12);
      const item = {
        ...fernanda.openCase,
        customer_name: "Wolfeschlegelsteinhausenbergerdorff".repeat(2),
        requested: 999_999_999.99,
        dossier: [
          ...fernanda.openCase.dossier,
          { label: "O que o cliente escreveu", value: written },
          { label: "Link", value: `https://exemplo.com/${"a".repeat(120)}` },
        ],
      };
      await api.reply("review/cases", { items: [item, { ...item, protocol: "BA-2026-OUTRO1" }] });
      await page.goto(`${home}/review`);
      await expect(page.getByText(written.trim())).toBeVisible();
      await expectNoSidewaysScroll(page);
    });
  });
}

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
        // Com lugar para duas colunas, a decisão está ao lado dos números, e ninguém rola para decidir.
        if (width >= 1280) await expect(approve).toBeInViewport({ ratio: 1 });
        await approve.click();
        await expect(
          page.getByText(copy.review.decision.reason_short.replace("{min}", "10"))
        ).toBeVisible();
        await expectSound(page);

        await api.reply(`review/cases/${PROTOCOL}`, fernanda.decided("denied", REASON));
        await page.getByRole("textbox", { name: copy.review.decision.reason }).fill(REASON);
        await page.getByRole("button", { name: copy.review.decision.reject }).click();
        await expect(page.getByRole("heading", { name: copy.review.done.rejected })).toBeVisible();
        await expectAccessible(page);
      });
    });
  }
}
