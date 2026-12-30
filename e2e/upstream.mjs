import { createServer } from "node:http";

/**
 * Uma API de mentira para testar o proxy de /api no servidor Next de verdade (ver proxy.spec.ts).
 *
 * Devolve o que recebeu, para o teste comparar. `?status=503` escolhe o status da resposta.
 */
createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const { searchParams } = new URL(request.url, "http://upstream");
  const status = Number(searchParams.get("status")) || 200;
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=60",
    "X-Request-ID": "resposta-0001",
    "X-Proxy-Secret": String(request.headers["x-proxy-secret"]),
    ...(status === 429 ? { "Retry-After": "12" } : {}),
  });
  if (status === 204) return response.end();
  const { method, url, headers } = request;
  response.end(JSON.stringify({ method, url, headers, body: Buffer.concat(chunks).toString() }));
}).listen(Number(process.env.PORT), "127.0.0.1");
