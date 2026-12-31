import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { decision } from "@/test/builders";
import { accountApi, reviewApi, reviewErrorCode } from "./people.service";

const fetchMock = vi.fn<typeof fetch>();
const context = { locale: "en" } as const;

beforeEach(() => vi.stubGlobal("fetch", fetchMock));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const answer = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () => Response.json(body, { status }));

function lastRequest() {
  const [url, init] = fetchMock.mock.lastCall!;
  return {
    url,
    method: init!.method,
    headers: init!.headers,
    body: init!.body ? JSON.parse(init!.body as string) : undefined,
  };
}

const REVIEW = { ...decision({ outcome: "pending_review" }), customer_name: "Ana", dossier: [] };

describe("mesa do analista", () => {
  it("lista com a sessão no cabeçalho, e ignora um item que não dá para mostrar", async () => {
    answer({ items: [REVIEW, { protocol: "quebrado" }, null] });
    const cases = await reviewApi.listCases("S1", context);
    expect(cases).toHaveLength(1);
    expect(lastRequest()).toMatchObject({
      url: "/api/review/cases",
      headers: { "X-Session-Id": "S1", "Accept-Language": "en" },
    });
  });

  it("só um 404 diz que não há mesa; 401 e 503 são falhas", async () => {
    answer({}, 404);
    expect(await reviewApi.listCases("S1", context)).toBeNull();
    for (const status of [401, 503]) {
      answer({}, status);
      await expect(reviewApi.listCases("S1", context)).rejects.toMatchObject({ status });
    }
  });

  it("uma linha de dossiê sem valor sai, e um caso sem dossiê ainda se decide", async () => {
    const dossier = [{ label: "Renda", value: null }, null, { label: "Dívidas", value: "Não" }];
    answer({ items: [{ ...REVIEW, dossier }, { ...REVIEW, dossier: null, customer_name: null }] });
    expect(await reviewApi.listCases("S1", context)).toMatchObject([
      { dossier: [{ label: "Dívidas", value: "Não" }] },
      { dossier: [], customer_name: "" },
    ]);
  });

  it("decide no endereço do protocolo", async () => {
    answer({ ...REVIEW, outcome: "approved" });
    const request = { decision: "approve", reason: "Renda conferida" } as const;
    const decided = await reviewApi.decide("S1", REVIEW.protocol, request, context);
    expect(decided.outcome).toBe("approved");
    expect(lastRequest()).toMatchObject({
      url: `/api/review/cases/${REVIEW.protocol}`,
      method: "POST",
      headers: { "X-Session-Id": "S1" },
      body: request,
    });
  });

  it("lê o código só dos 409", () => {
    const error = (status: number, code: string) => new HttpError("http", status, { code });
    expect(reviewErrorCode(error(409, "above_authority"))).toBe("above_authority");
    expect(reviewErrorCode(error(409, "already_decided"))).toBe("already_decided");
    expect(reviewErrorCode(error(409, "codigo_do_futuro"))).toBeNull();
    expect(reviewErrorCode(error(500, "already_decided"))).toBeNull();
  });
});

describe("dados do visitante", () => {
  it("exporta o que o servidor mandar, e um 404 quer dizer que ele não oferece", async () => {
    answer({ profile: { score: 680 } });
    expect(await accountApi.exportData("S1", context)).toEqual({ profile: { score: 680 } });
    answer({}, 404);
    expect(await accountApi.exportData("S1", context)).toBeNull();
  });

  it("apagar aceita uma resposta sem corpo", async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 204 }));
    await expect(accountApi.deleteData("S1", context)).resolves.toBeUndefined();
    expect(lastRequest()).toMatchObject({ url: "/api/me", method: "DELETE" });
  });
});

describe("acesso de um agente", () => {
  it("cria com o valor máximo e entrega o token desta vez", async () => {
    answer({
      token: "t0k",
      url: "https://x/mcp",
      scopes: ["read", "approve"],
      max_amount: 5000,
      expires_at: "2026-12-30T18:00:00Z",
      country: "US",
      currency: "USD",
    });
    const access = await accountApi.createAgentAccess("S1", { max_amount: 5000 }, context);
    expect(lastRequest().body).toEqual({ session_id: "S1", max_amount: 5000, locale: "en" });
    // Um escopo que a tela não sabe explicar não aparece com um nome inventado.
    expect(access).toMatchObject({ token: "t0k", scopes: ["read"], calls: [], country: "US" });
  });

  it("sem acesso ativo vem sem validade; sem o recurso vem nulo", async () => {
    answer({ url: "https://x/mcp", expires_at: null });
    expect(await accountApi.getAgentAccess("S1", context)).toMatchObject({ expires_at: null });
    answer({}, 404);
    expect(await accountApi.getAgentAccess("S1", context)).toBeNull();
    fetchMock.mockImplementation(async () => new Response(null, { status: 204 }));
    expect(await accountApi.getAgentAccess("S1", context)).toBeNull();
  });

  it("uma chamada sem data não derruba a lista, e uma página no lugar do JSON é erro", async () => {
    const call = { tool: "get_credit_summary", at: "2026-12-30T17:20:00Z", outcome: "ok" };
    answer({ url: "https://x/mcp", calls: [call, { tool: "x" }, { ...call, at: null }, null] });
    expect(await accountApi.getAgentAccess("S1", context)).toMatchObject({ calls: [call] });
    answer("<html>");
    await expect(accountApi.getAgentAccess("S1", context)).rejects.toBeInstanceOf(HttpError);
  });

  it("criado sem token é uma falha, porque não há o que copiar", async () => {
    answer({ url: "https://x/mcp", expires_at: "2026-12-30T18:00:00Z" });
    await expect(
      accountApi.createAgentAccess("S1", { max_amount: 5000 }, context)
    ).rejects.toMatchObject({ kind: "invalid_response" });
  });

  it("revogar o que já não existe vale como feito", async () => {
    answer({}, 404);
    await expect(accountApi.revokeAgentAccess("S1", context)).resolves.toBeUndefined();
  });
});
