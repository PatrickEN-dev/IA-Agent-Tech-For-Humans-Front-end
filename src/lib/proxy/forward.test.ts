// @vitest-environment node
import { createServer, type IncomingHttpHeaders, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeFailure, wasRefused } from "@/lib/conversation/failure";
import { HttpError, requestJson } from "@/lib/http";
import { MESSAGES } from "@/test/messages";
import { MAX_BODY_BYTES } from "./body";
import { forward, type Upstream } from "./forward";

/** Uma API de mentira que responde de verdade pela rede, e guarda o que recebeu. */

const SECRET = "segredo-so-deste-teste";

interface Received {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

let server: Server;
let url: string;
let received: Received[];
let respond: RequestListener;

beforeEach(async () => {
  received = [];
  respond = (_request, response) => {
    response.setHeader("Content-Type", "application/json");
    response.end('{"ok":true}');
  };
  server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    received.push({
      method: request.method!,
      url: request.url!,
      headers: request.headers,
      body: Buffer.concat(chunks).toString(),
    });
    respond(request, response);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

const send = (path: string, init: RequestInit = {}, upstream: Partial<Upstream> = {}) =>
  forward(new Request(`https://banco.example${path}`, init), { url, secret: SECRET, ...upstream });

/** Responde com um status, os cabeçalhos e o corpo dados. */
const answer = (status: number, body: string, headers: Record<string, string> = {}) => {
  respond = (_request, response) => {
    response.writeHead(status, { "Content-Type": "application/json", ...headers });
    response.end(body);
  };
};

describe("o que chega à API", () => {
  it.each(["GET", "POST", "PUT", "PATCH", "DELETE"])("%s mantém método, caminho e busca", async (method) => {
    await send("/api/unified/actions/a%2F1?x=1&y=%20", { method });
    expect(received).toMatchObject([{ method, url: "/api/unified/actions/a%2F1?x=1&y=%20" }]);
  });

  it.each(["/api/%2e%2e/docs", "/api/x/../../health", "/apidocs", "/api"])(
    "%s sai de /api, e nem chega à API",
    async (path) => {
      expect((await send(path)).status).toBe(404);
      expect(received).toHaveLength(0);
    }
  );

  it.each(["/api//outro.example/x", "/api/@outro.example/", "/api/..%2fdocs"])(
    "%s continua sendo um caminho da nossa API, e não outro endereço",
    async (path) => {
      await send(path);
      expect(received).toMatchObject([{ url: path }]);
    }
  );

  it("uma barra no fim do endereço configurado não vira duas", async () => {
    await send("/api/me", {}, { url: `${url}/` });
    expect(received[0].url).toBe("/api/me");
  });

  it("um espaço ou uma quebra de linha colados com o endereço não fazem parte dele", async () => {
    await send("/api/me", {}, { url: ` ${url}/\n` });
    expect(received[0].url).toBe("/api/me");
  });

  it("o corpo e os cabeçalhos do contrato passam sem mudança", async () => {
    const body = JSON.stringify({ message: "olá, quero R$ 5 mil" });
    const headers = {
      "content-type": "application/json",
      "accept-language": "pt-BR",
      authorization: "Bearer abc",
      "x-session-id": "S1",
      "x-request-id": "pedido-0001",
    };
    await send("/api/unified/chat", { method: "POST", body, headers });
    expect(received[0].body).toBe(body);
    expect(received[0].headers).toMatchObject(headers);
  });

  it("o que não está no contrato fica de fora", async () => {
    await send("/api/me", {
      headers: { Cookie: "a=1", "X-Forwarded-For": "6.6.6.6", Forwarded: "for=6.6.6.6", "X-Outro": "1" },
    });
    for (const name of ["cookie", "x-forwarded-for", "forwarded", "x-outro"]) {
      expect(received[0].headers).not.toHaveProperty(name);
    }
  });

  it.each(["curto", "com espaço no meio", "a".repeat(65), "id;rm-rf-tudo", "52998224725", "529-982-247-25"])(
    "o id de pedido %j não serve, e a API cria o dela",
    async (id) => {
      await send("/api/me", { headers: { "X-Request-ID": id } });
      expect(received[0].headers).not.toHaveProperty("x-request-id");
    }
  );
});

describe("de quem é o pedido", () => {
  const FORGED = { "X-Proxy-Secret": "chute", "X-Client-IP": "6.6.6.6" };

  it("o segredo e o endereço são os nossos, e não os que o navegador escreveu", async () => {
    await send("/api/me", { headers: { ...FORGED, "X-Vercel-Forwarded-For": "203.0.113.7" } });
    expect(received[0].headers).toMatchObject({
      "x-proxy-secret": SECRET,
      "x-client-ip": "203.0.113.7",
    });
  });

  it("sem endereço da Vercel, o do navegador também não vale", async () => {
    await send("/api/me", { headers: FORGED });
    expect(received[0].headers["x-proxy-secret"]).toBe(SECRET);
    expect(received[0].headers).not.toHaveProperty("x-client-ip");
  });

  it.each([undefined, "", "  \n"])("com o segredo %j, nenhum dos dois é enviado", async (secret) => {
    const headers = { ...FORGED, "X-Vercel-Forwarded-For": "203.0.113.7" };
    await send("/api/me", { headers }, { secret });
    expect(received[0].headers).not.toHaveProperty("x-proxy-secret");
    expect(received[0].headers).not.toHaveProperty("x-client-ip");
  });

  it("uma quebra de linha colada com o segredo não vai junto", async () => {
    await send("/api/me", {}, { secret: `${SECRET}\n` });
    expect(received[0].headers["x-proxy-secret"]).toBe(SECRET);
  });
});

describe("o que volta ao navegador", () => {
  it("status, corpo, Retry-After e X-Request-ID voltam como vieram, sem cache", async () => {
    const body = '{"detail":{"code":"rate_limited","message":"Espere 12 s."}}';
    answer(429, body, { "Retry-After": "12", "X-Request-ID": "abcdef012345" });
    const response = await send("/api/unified/chat", { method: "POST", body: "{}" });
    expect(response.status).toBe(429);
    expect(await response.text()).toBe(body);
    expect(Object.fromEntries(response.headers)).toEqual({
      "cache-control": "no-store",
      "content-type": "application/json",
      "retry-after": "12",
      "x-request-id": "abcdef012345",
    });
  });

  it("o segredo não volta, nem que a API o devolva, e o cache dela não vale", async () => {
    answer(200, "{}", {
      "X-Proxy-Secret": SECRET,
      "Cache-Control": "public, max-age=60",
      "Set-Cookie": "a=1",
    });
    const response = await send("/api/me");
    expect(Object.fromEntries(response.headers)).toEqual({
      "cache-control": "no-store",
      "content-type": "application/json",
    });
  });

  it("uma página de erro da hospedagem volta como texto, e não roda neste site", async () => {
    answer(503, "<script>1</script>", { "Content-Type": "text/html" });
    const response = await send("/api/me");
    expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    answer(200, "{}", { "Content-Type": "application/json; charset=utf-8" });
    expect((await send("/api/me")).headers.get("Content-Type")).toBe("application/json; charset=utf-8");
  });

  it("dois pedidos iguais chegam os dois à API", async () => {
    await send("/api/demo/personas");
    await send("/api/demo/personas");
    expect(received).toHaveLength(2);
  });

  it("204 volta sem corpo", async () => {
    respond = (_request, response) => response.writeHead(204).end();
    const response = await send("/api/me", { method: "DELETE" });
    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
  });

  it("um desvio não é seguido: o segredo iria junto", async () => {
    answer(307, "", { Location: `${url}/outro` });
    const response = await send("/api/me");
    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBeNull();
    expect(received).toHaveLength(1);
  });

  it.each([
    [500, '{"detail":"Erro interno"}'],
    [502, "<html>Bad gateway</html>"],
    [503, "<html>Service waking up</html>"],
    [504, ""],
  ])("um %d da API passa como veio", async (status, body) => {
    answer(status, body);
    const response = await send("/api/unified/init", { method: "POST", body: "{}" });
    expect(response.status).toBe(status);
    expect(await response.text()).toBe(body);
  });
});

describe("corpo grande demais", () => {
  const post = (body: BodyInit, headers: Record<string, string> = {}) =>
    send("/api/unified/chat", { method: "POST", body, headers, duplex: "half" } as RequestInit);

  /** Um envio em pedaços, que não diz o tamanho. */
  const pieces = (count: number, size: number) => {
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent++ < count) controller.enqueue(new Uint8Array(size).fill(97));
        else controller.close();
      },
    });
    return { stream, sent: () => sent };
  };

  it("64 KB certos passam", async () => {
    expect((await post("a".repeat(MAX_BODY_BYTES))).status).toBe(200);
    expect(received[0].body).toHaveLength(MAX_BODY_BYTES);
  });

  it.each([
    ["pt-BR", "pt-BR"],
    ["en", "en"],
  ] as const)("um byte a mais é 413, com o formato da API e a frase em %s", async (locale, language) => {
    const response = await post("a".repeat(MAX_BODY_BYTES + 1), { "Accept-Language": language });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      detail: { code: "body_too_large", message: MESSAGES[locale].errors.too_long },
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(received).toHaveLength(0);
  });

  it("sem tamanho declarado, a leitura para assim que passa do limite", async () => {
    const { stream, sent } = pieces(1000, 16_384);
    expect((await post(stream)).status).toBe(413);
    expect(sent()).toBeLessThan(10);
    expect(received).toHaveLength(0);
  });

  it("em pedaços e dentro do limite, chega inteiro", async () => {
    await post(pieces(3, 1000).stream);
    expect(received[0].body).toBe("a".repeat(3000));
  });
});

describe("quando a API não responde", () => {
  /** A falha como a conversa a enxerga: do proxy, pelo cliente HTTP, até a frase da tela. */
  async function seenByTheStore(response: Response) {
    vi.stubGlobal("fetch", async () => response);
    const error = await requestJson("/api/x", { timeoutMs: 1000 }).catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(HttpError);
    return describeFailure(error);
  }

  it("demora demais: 504, que a conversa lê como servidor iniciando", async () => {
    respond = () => {};
    const response = await send("/api/unified/chat", { method: "POST", body: "{}" }, { timeoutMs: 50 });
    expect(response.status).toBe(504);
    const failure = await seenByTheStore(response);
    expect(failure).toMatchObject({ reason: "starting", detail: null });
    // O pedido pode ter sido atendido: "não enviada" faria o cliente repetir.
    expect(wasRefused(failure)).toBe(false);
  });

  it("um corpo que começa e não termina também tem prazo", async () => {
    respond = (_request, response) => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.write('{"ok":');
    };
    expect((await send("/api/me", {}, { timeoutMs: 100 })).status).toBe(504);
  });

  it("fora do ar: 502 no formato da API, e o log não cita o segredo", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await send("/api/me", { headers: { "Accept-Language": "en" } }, {
      url: "http://127.0.0.1:1",
    });
    expect(response.status).toBe(502);
    expect(await response.clone().json()).toEqual({ detail: MESSAGES.en.errors.starting });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await seenByTheStore(response)).toMatchObject({ reason: "starting", detail: null });
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toContain(SECRET);
  });

  it("um segredo que não cabe em um cabeçalho não aparece no log nem na resposta", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = "segredo\ncom-quebra";
    const response = await send("/api/me", {}, { secret });
    expect(response.status).toBe(502);
    expect(`${await response.text()} ${JSON.stringify(log.mock.calls)}`).not.toContain("com-quebra");
  });

  it("um 503 da API enquanto acorda é lido da mesma forma", async () => {
    answer(503, "<html>");
    expect(await seenByTheStore(await send("/api/me"))).toMatchObject({ reason: "starting" });
  });

  it("se o visitante desistiu, a chamada à API também termina", async () => {
    const controller = new AbortController();
    let closed = false;
    respond = (_request, response) => {
      response.on("close", () => (closed = true));
      controller.abort();
    };
    const response = await send("/api/me", { signal: controller.signal });
    expect(response.status).toBe(499);
    await vi.waitFor(() => expect(closed).toBe(true));
  });
});
