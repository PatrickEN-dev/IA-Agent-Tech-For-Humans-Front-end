import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { chatResponse, persona, snapshot } from "@/test/builders";
import { chatApi } from "./api.service";

const fetchMock = vi.fn<typeof fetch>();

/** Quem lê em inglês no país do idioma, como na primeira visita a /en. */
const AMERICAN = { locale: "en", country: "US" } as const;

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async () => Response.json(chatResponse()));
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function lastRequest() {
  const [url, init] = fetchMock.mock.lastCall!;
  return {
    url,
    method: init!.method,
    headers: init!.headers as Record<string, string>,
    body: init!.body ? JSON.parse(init!.body as string) : undefined,
  };
}

describe("chamadas do contrato", () => {
  it("init manda o idioma da interface e o país da tela", async () => {
    await chatApi.init(AMERICAN);
    expect(lastRequest()).toMatchObject({
      url: "/api/unified/init",
      method: "POST",
      body: { locale: "en", country: "US" },
    });
  });

  it("chat manda a sessão no corpo, com o id da mensagem", async () => {
    await chatApi.sendMessage(
      { sessionId: "S1", message: "oi", clientMessageId: "M1" },
      { locale: "pt-BR", country: "BR" }
    );
    expect(lastRequest()).toMatchObject({
      url: "/api/unified/chat",
      body: { session_id: "S1", message: "oi", client_message_id: "M1", locale: "pt-BR", country: "BR" },
    });
    expect(lastRequest().headers).not.toHaveProperty("X-Session-Id");
  });

  it("confirmar uma ação vai para o endereço dela", async () => {
    await chatApi.resolveAction(
      { sessionId: "S1", actionId: "a/1", decision: "confirm" },
      AMERICAN
    );
    expect(lastRequest()).toMatchObject({
      url: "/api/unified/actions/a%2F1",
      body: { session_id: "S1", decision: "confirm", locale: "en", country: "US" },
    });
  });

  it("entrar como persona sem sessão omite o campo", async () => {
    await chatApi.demoLogin({ sessionId: null, personaId: "maria" }, AMERICAN);
    expect(lastRequest().body).toEqual({ persona_id: "maria", locale: "en", country: "US" });
  });

  it("a retomada manda o id no cabeçalho, nunca na URL", async () => {
    fetchMock.mockResolvedValue(Response.json(snapshot({ session_id: "segredo" })));
    await chatApi.resume("segredo", { locale: "en" });
    expect(lastRequest()).toMatchObject({
      url: "/api/unified/session",
      method: "GET",
      headers: { "X-Session-Id": "segredo", "Accept-Language": "en" },
    });
  });
});

describe("retomada", () => {
  it.each([400, 401, 404, 410, 422])("%d quer dizer que a sessão acabou", async (status) => {
    fetchMock.mockResolvedValue(Response.json({}, { status }));
    await expect(chatApi.resume("S1", { locale: "en" })).resolves.toBeNull();
  });

  it.each([408, 429, 500, 503])("%d é passageiro, e a sessão continua valendo", async (status) => {
    fetchMock.mockResolvedValue(Response.json({}, { status }));
    await expect(chatApi.resume("S1", { locale: "en" })).rejects.toBeInstanceOf(HttpError);
  });
});

describe("personas", () => {
  it("pede os clientes de um país, também quando é o Brasil", async () => {
    await chatApi.getPersonas(AMERICAN);
    expect(lastRequest()).toMatchObject({ url: "/api/demo/personas?country=US", method: "GET" });
    await chatApi.getPersonas({ locale: "en", country: "BR" });
    expect(lastRequest().url).toBe("/api/demo/personas?country=BR");
  });

  it.each([
    ["fora do modo demo", () => Response.json({ detail: "x" }, { status: 404 })],
    ["com resposta estranha", () => Response.json({ demo_mode: true })],
  ])("%s, o chat segue sem elas", async (_name, respond) => {
    fetchMock.mockImplementation(async () => respond());
    await expect(chatApi.getPersonas(AMERICAN)).resolves.toBeNull();
  });

  it("um item estragado na lista não derruba a tela nem esconde os outros", async () => {
    const personas = [null, "x", { nome: "Sem id" }, persona()];
    fetchMock.mockResolvedValue(Response.json({ demo_mode: true, signup_enabled: true, personas }));
    const data = await chatApi.getPersonas(AMERICAN);
    expect(data).toMatchObject({ signup_enabled: true, personas: [persona()] });
  });

  it.each([
    ["rede fora", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["servidor acordando", () => Response.json({}, { status: 503 })],
  ])("%s é passageiro: quem chama decide se insiste", async (_name, respond) => {
    fetchMock.mockImplementation(async () => respond());
    await expect(chatApi.getPersonas(AMERICAN)).rejects.toBeInstanceOf(HttpError);
  });
});
