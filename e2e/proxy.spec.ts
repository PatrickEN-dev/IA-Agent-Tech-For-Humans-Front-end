import { expect, test } from "./fixtures";

/**
 * O proxy de /api no servidor de produção do Next. As regras dele estão em
 * src/lib/proxy/forward.test.ts; aqui se confere o que só o servidor de verdade mostra: a rota
 * recebe todos os métodos, o caminho não é reescrito e nada é guardado em cache.
 *
 * `request` fala direto com o servidor, sem passar pela API simulada no navegador.
 */

test("o pedido chega inteiro à API, sem o que o navegador tentou forjar", async ({ request }) => {
  const response = await request.post("/api/unified/actions/a%2F1?x=1", {
    data: { message: "olá" },
    headers: {
      "Accept-Language": "en",
      "X-Session-Id": "S1",
      "X-Request-ID": "pedido-0001",
      "X-Proxy-Secret": "chute",
      "X-Client-IP": "6.6.6.6",
      "X-Vercel-Forwarded-For": "203.0.113.7, 10.0.0.1",
      Cookie: "a=1",
    },
  });
  const seen = await response.json();
  expect(seen).toMatchObject({
    method: "POST",
    url: "/api/unified/actions/a%2F1?x=1",
    body: '{"message":"olá"}',
    headers: {
      "accept-language": "en",
      "x-session-id": "S1",
      "x-request-id": "pedido-0001",
      "x-client-ip": "203.0.113.7",
    },
  });
  expect(seen.headers["x-proxy-secret"]).toBeTruthy();
  expect(seen.headers["x-proxy-secret"]).not.toBe("chute");
  expect(seen.headers).not.toHaveProperty("cookie");

  expect(response.headers()).toMatchObject({
    "cache-control": "no-store",
    "x-request-id": "resposta-0001",
  });
  expect(response.headers()).not.toHaveProperty("x-proxy-secret");
});

for (const method of ["GET", "PUT", "PATCH", "DELETE"]) {
  test(`${method} atravessa o proxy`, async ({ request }) => {
    const response = await request.fetch("/api/me", { method });
    expect(await response.json()).toMatchObject({ method, url: "/api/me" });
  });
}

test("status, 204 e Retry-After voltam como a API mandou", async ({ request }) => {
  for (const status of [204, 404, 409, 500, 502, 503, 504]) {
    const response = await request.delete(`/api/me?status=${status}`);
    expect(response.status()).toBe(status);
    expect(response.headers()["cache-control"]).toBe("no-store");
  }
  const limited = await request.get("/api/me?status=429");
  expect(limited.headers()["retry-after"]).toBe("12");
});

test("mais de 64 KB é recusado sem chegar à API", async ({ request }) => {
  const post = (size: number) => request.post("/api/unified/chat", { data: "a".repeat(size) });
  expect((await post(65_536)).status()).toBe(200);
  const refused = await post(65_537);
  expect(refused.status()).toBe(413);
  expect(await refused.json()).toMatchObject({ detail: { code: "body_too_large" } });
});

test("outro site não consegue chamar a API por aqui", async ({ request }) => {
  const response = await request.fetch("/api/unified/chat", {
    method: "OPTIONS",
    headers: { Origin: "https://outro.example", "Access-Control-Request-Method": "POST" },
  });
  expect(response.headers()).not.toHaveProperty("access-control-allow-origin");
});
