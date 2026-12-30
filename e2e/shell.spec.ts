import { expect, test } from "./fixtures";

/** O que envolve o app: ícones, manifesto e as telas de quando algo não existe ou quebra. */

test("o manifesto e os ícones existem", async ({ page, home }) => {
  await page.goto(home);
  const head = page.locator("head");
  const manifestUrl = await head.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await page.request.get(manifestUrl!)).json();
  expect(manifest).toMatchObject({ name: "Banco Ágil", start_url: "/" });

  const icons = [
    ...manifest.icons.map((icon: { src: string }) => icon.src),
    await head.locator('link[rel="apple-touch-icon"]').getAttribute("href"),
  ];
  expect(icons).toHaveLength(4);
  for (const icon of icons) {
    const response = await page.request.get(icon);
    expect(response.status(), icon).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
});

test("a 404 já sai escrita do servidor, no idioma do endereço", async ({ request, api, copy, home }) => {
  const response = await request.get(`${home}/nao-existe`);
  expect(response.status()).toBe(404);
  // Só a marcação: os dados que o Next manda para o React também contêm o texto.
  const html = (await response.text()).replace(/<script[^>]*>[\s\S]*?<\/script>/g, "");
  expect(html).toContain(`<html lang="${api.locale}"`);
  expect(html).toContain(`<title>${copy.not_found.title}</title>`);
  expect(html).toMatch(new RegExp(`<h1[^>]*>${copy.not_found.title}</h1>`));
  expect(html).toMatch(new RegExp(`<a [^>]*href="${home}"`));
});

test("um endereço fora dos idiomas também tem texto", async ({ request }) => {
  const response = await request.get("/foo.txt");
  expect(response.status()).toBe(404);
  expect(await response.text()).toMatch(/<h1[^>]*>[^<]+<\/h1>/);
});

test("uma falha ao desenhar a tela mostra a saída, e recarregar resolve", async ({
  page,
  copy,
  home,
}) => {
  // Só o que esta tela formata quebra, e só até a recarga.
  await page.addInitScript(() => {
    if (sessionStorage.getItem("quebrou")) return;
    sessionStorage.setItem("quebrou", "sim");
    Object.defineProperty(Intl.NumberFormat.prototype, "format", {
      get() {
        throw new Error("falha de propósito");
      },
    });
  });
  await page.goto(home);

  const alert = page.getByRole("alert").filter({ hasText: copy.crash.title });
  await expect(alert).toContainText(copy.crash.text);
  await alert.getByRole("button", { name: copy.crash.retry }).click();
  await expect(page.getByRole("heading", { name: copy.entry.title })).toBeVisible();
  await expect(page.getByRole("button", { name: /Maria Helena Santos/ })).toBeVisible();
});
