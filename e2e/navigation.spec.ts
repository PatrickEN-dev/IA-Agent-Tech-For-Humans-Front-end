
import { expect, test } from "./fixtures";

test("o sitemap tem as três páginas nos dois idiomas", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const path of ["", "/how-it-works", "/review"]) {
    expect(sitemap).toContain(`/pt${path}</loc>`);
    expect(sitemap).toContain(`/en${path}</loc>`);
  }
});
