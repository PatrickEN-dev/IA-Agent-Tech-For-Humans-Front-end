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
  const response = await request.post("/api/unified/init", { data: {}, maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ url: "/api/unified/init" });
});
