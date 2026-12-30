import { expect, test } from "./fixtures";

test("a primeira visita abre no idioma do navegador", async ({ page, api, home }) => {
  await page.goto("/");
  await expect(page).toHaveURL(new RegExp(`${home}$`));
  await expect(page.locator("html")).toHaveAttribute("lang", api.locale);
});

test("um link com idioma vale mais que o navegador", async ({ page, home }) => {
  const other = home === "/en" ? { path: "/pt", lang: "pt-BR" } : { path: "/en", lang: "en" };
  await page.goto(other.path);
  await expect(page).toHaveURL(new RegExp(`${other.path}$`));
  await expect(page.locator("html")).toHaveAttribute("lang", other.lang);
});

test("trocar de idioma mantém a conversa, e o próximo turno já vai no idioma novo", async ({
  page,
  api,
  copy,
  home,
}) => {
  const target =
    home === "/en"
      ? { path: "/pt", locale: "pt-BR", link: /^PT/, end: "Encerrar atendimento" }
      : { path: "/en", locale: "en", link: /^EN/, end: "End conversation" };

  await page.goto(home);
  await page.getByRole("button", { name: /Maria Helena Santos/ }).click();
  await page.getByRole("button", { name: copy.chips.consultar_limite.label }).first().click();
  const log = page.getByRole("log");
  await expect(log).toContainText(/R\$\s500/);
  const before = await log.locator("[data-message-id]").allInnerTexts();

  await page.getByRole("banner").getByRole("link", { name: target.link }).click();
  await expect(page).toHaveURL(new RegExp(`${target.path}$`));
  await expect(page.locator("html")).toHaveAttribute("lang", target.locale);
  await expect(page.getByRole("button", { name: target.end })).toBeVisible();

  // As mensagens ficam como estavam, marcadas com o idioma em que foram escritas.
  expect(await log.locator("[data-message-id]").allInnerTexts()).toEqual(before);
  await expect(log.locator("[data-message-id] > [lang]").first()).toHaveAttribute("lang", api.locale);
  // Sem sessão nova e sem consulta ao servidor: a conversa nem chegou a sair da memória.
  expect(api.callsTo("unified/init")).toHaveLength(1);
  expect(api.callsTo("unified/session")).toHaveLength(0);

  const yes = target.locale === "en" ? "Yes" : "Sim";
  await page.getByRole("button", { name: yes, exact: true }).click();
  await expect.poll(() => api.callsTo("unified/chat").length).toBe(2);
  expect(api.callsTo("unified/chat")[1].body).toMatchObject({
    session_id: "sessao-de-maria",
    message: yes.toLowerCase(),
    locale: target.locale,
  });
});

test("o que estava escrito e não foi enviado sobrevive à troca de idioma", async ({ page, home, copy }) => {
  await page.goto(home);
  await page.getByRole("textbox", { name: copy.composer.label }).fill("quero 10 mil");
  const other = home === "/en" ? { path: "/pt", link: /^PT/ } : { path: "/en", link: /^EN/ };
  await page.getByRole("banner").getByRole("link", { name: other.link }).click();
  await expect(page).toHaveURL(new RegExp(`${other.path}$`));
  await expect(page.getByRole("textbox")).toHaveValue("quero 10 mil");
});

test("cada idioma declara o seu par, o canônico e o cartão de compartilhamento", async ({
  page,
  copy,
  home,
}) => {
  await page.goto(home);
  const head = page.locator("head");
  await expect(page).toHaveTitle(copy.meta.title);
  await expect(head.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${home}$`));
  for (const [lang, path] of [["pt-BR", "/pt"], ["en", "/en"]]) {
    await expect(head.locator(`link[rel="alternate"][hreflang="${lang}"]`)).toHaveAttribute(
      "href",
      new RegExp(`${path}$`)
    );
  }
  await expect(head.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveCount(1);
  await expect(head.locator('meta[property="og:title"]')).toHaveAttribute("content", copy.meta.title);

  const image = await head.locator('meta[property="og:image"]').getAttribute("content");
  const { pathname, search } = new URL(image!);
  const response = await page.request.get(pathname + search);
  expect(response.headers()["content-type"]).toBe("image/png");
});

test("endereço desconhecido mostra o 404 no idioma certo, com volta para o chat", async ({
  page,
  copy,
  home,
}) => {
  const response = await page.goto(`${home}/nao-existe`);
  expect(response!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: copy.not_found.title })).toBeVisible();
  await page.getByRole("link", { name: copy.not_found.back }).click();
  await expect(page).toHaveURL(new RegExp(`${home}$`));
});

test("a API nunca é redirecionada para um idioma", async ({ request }) => {
  // Não há back-end neste teste: basta saber que o pedido foi repassado, e não desviado.
  const response = await request.post("/api/unified/init", { data: {}, maxRedirects: 0 });
  expect([307, 308, 404]).not.toContain(response.status());
});
