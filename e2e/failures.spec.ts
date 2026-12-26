import { expect, test } from "@playwright/test";
import { INIT_RESPONSE, LIMIT_RESPONSE, mockApi } from "./fixtures";

/**
 * O que o cliente vê quando algo dá errado, e quando o atendimento termina.
 *
 * O relógio é controlado pelo teste: o aviso de cold start e as novas tentativas
 * dependem de segundos de espera, que aqui são adiantados em vez de cumpridos.
 */

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test("avisa que o servidor está iniciando quando a primeira resposta demora", async ({ page }) => {
  let responder = () => {};
  const acordou = new Promise<void>((resolve) => (responder = resolve));
  await page.route("**/api/unified/init", async (route) => {
    await acordou;
    await route.fulfill({ json: INIT_RESPONSE });
  });

  await page.clock.install();
  await page.goto("/");
  await expect(page.getByText("Conectando ao assistente")).toBeVisible();
  await expect(page.getByText(/O servidor está iniciando/)).toHaveCount(0);

  await page.clock.fastForward(4_000);
  await expect(page.getByText(/O servidor está iniciando/)).toBeVisible();

  responder();
  await expect(page.getByText("Qual é o seu CPF?")).toBeVisible();
  await expect(page.getByText(/O servidor está iniciando/)).toHaveCount(0);
});

test("depois de três falhas mostra o erro, e tentar de novo recupera o chat", async ({ page }) => {
  let chamadas = 0;
  let noAr = false;
  await page.route("**/api/unified/init", (route) => {
    chamadas += 1;
    return noAr ? route.fulfill({ json: INIT_RESPONSE }) : route.fulfill({ status: 503, json: {} });
  });

  await page.clock.install();
  await page.goto("/");
  await expect.poll(() => chamadas).toBe(1);

  // As esperas entre tentativas crescem (1,5 s e 3 s).
  await expect(async () => {
    await page.clock.fastForward(3_000);
    expect(chamadas).toBe(3);
  }).toPass();

  const erro = page.getByRole("alert").filter({ hasText: "Não consegui iniciar o atendimento" });
  await expect(erro).toContainText("O servidor está indisponível");

  noAr = true;
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByText("Qual é o seu CPF?")).toBeVisible();
  await expect(erro).toHaveCount(0);
});

test("um 422 vira uma frase legível e a conversa continua", async ({ page }) => {
  // O FastAPI devolve `detail` como lista de objetos; renderizá-la derrubaria a página.
  const respostas = [
    { status: 422, json: { detail: [{ loc: ["body", "message"], msg: "too long", type: "x" }] } },
    { status: 200, json: LIMIT_RESPONSE },
  ];
  await page.route("**/api/unified/chat", (route) => route.fulfill(respostas.shift()!));
  await page.goto("/");

  const campo = page.getByRole("textbox", { name: "Mensagem" });
  await campo.fill("mensagem que o servidor recusa");
  await campo.press("Enter");
  await expect(page.getByRole("alert").first()).toContainText("Não consegui entender essa mensagem");

  await campo.fill("meu limite");
  await campo.press("Enter");
  await expect(page.getByText(/R\$ 500,00/).first()).toBeVisible();
});

test("encerrar o atendimento descarta a credencial antes do próximo", async ({ page }) => {
  const credenciais: (string | undefined)[] = [];
  await page.route("**/api/unified/init", (route) => {
    credenciais.push(route.request().headers()["authorization"]);
    return route.fulfill({ json: INIT_RESPONSE });
  });
  await page.route("**/api/unified/chat", (route) =>
    route.fulfill({
      json: {
        ...LIMIT_RESPONSE,
        message: "Até logo, Maria!",
        state: "goodbye",
        available_actions: [],
      },
    })
  );

  await page.goto("/");
  await page.getByRole("button", { name: /Maria Helena Santos/ }).first().click();
  await expect(page.getByText(/cliente de demonstração/)).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("auth_token"))).toBe("token-de-teste");

  await page.getByRole("textbox", { name: "Mensagem" }).fill("tchau");
  await page.getByRole("textbox", { name: "Mensagem" }).press("Enter");
  await expect(page.getByText("Atendimento encerrado")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Mensagem" })).toHaveCount(0);

  await page.getByRole("button", { name: "Iniciar novo atendimento" }).click();
  await expect(page.getByText("Qual é o seu CPF?")).toBeVisible();
  await expect(page.getByText("Até logo, Maria!")).toHaveCount(0);
  expect(credenciais).toEqual([undefined, undefined]);
  expect(await page.evaluate(() => sessionStorage.getItem("auth_token"))).toBeNull();
});
