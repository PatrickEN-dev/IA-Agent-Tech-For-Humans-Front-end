import { describe, expect, it } from "vitest";
import { HttpError } from "@/lib/http";
import type { OrchestratorState } from "@/types/api";
import { OLD_API, chatResponse, persona, snapshot } from "@/test/builders";
import { messagesFrom, sessionFrom } from "./turns";
import { parseChatResponse, parsePersonas, parseSnapshot } from "./wire";

/** O que o back-end anterior a este contrato devolve: nenhum dos campos novos. */
function oldResponse(state: OrchestratorState, extra: object = {}) {
  return {
    session_id: "S1",
    message: "texto que ninguém deve ler para decidir",
    state,
    authenticated: true,
    current_agent: "triage",
    available_actions: ["cancelar"],
    token: "jwt",
    ...extra,
  };
}

describe("resposta do contrato atual", () => {
  it("passa inteira", () => {
    const response = chatResponse({
      locale: "en",
      expects: "yes_no",
      pending_offer: { intent: "interview" },
      insight: { code: "room", message: "You have room", action: null },
    });
    expect(parseChatResponse(response)).toEqual(response);
  });

  it("nunca deixa o token entrar no app", () => {
    expect(parseChatResponse({ ...chatResponse(), token: "jwt" })).not.toHaveProperty("token");
  });

  it("`expects: null` quer dizer que nada é esperado, e não que o campo faltou", () => {
    const body = { ...chatResponse({ state: "interview_debts" }), expects: null };
    expect(parseChatResponse(body).expects).toBeNull();
  });

  it("um valor de `expects` que esta versão não conhece vira resposta livre", () => {
    expect(parseChatResponse({ ...chatResponse(), expects: "iris_scan" }).expects).toBeNull();
  });
});

describe("o país", () => {
  const american = { country: "US", currency: "USD" } as const;

  it("vem com a ordem da data, na resposta, na retomada e em cada cliente", () => {
    const status = { ...american, date_order: "mdy", expects: "customer_id" } as const;
    expect(parseChatResponse(chatResponse(status))).toMatchObject(status);
    expect(parseSnapshot(snapshot(status))).toMatchObject(status);
    expect(sessionFrom(parseSnapshot(snapshot(status)))).toMatchObject(status);
    expect(parseChatResponse(chatResponse({ expects: "state" })).expects).toBe("state");
    const list = { demo_mode: true, personas: [persona(american)] };
    expect(parsePersonas(list)!.personas[0]).toMatchObject(american);
  });

  it("fica vazio em um back-end antigo, e em um código que esta tela não sabe escrever", () => {
    for (const strange of [OLD_API, { country: "FR", currency: "EUR", date_order: "ymd" }]) {
      const { country, currency, date_order } = parseChatResponse({ ...chatResponse(), ...strange });
      expect([country, currency, date_order]).toEqual([undefined, undefined, undefined]);
    }
  });
});

describe("ids, versão e bastidores", () => {
  it("chegam na resposta e na retomada", () => {
    const trace = { request_id: "r1" };
    expect(parseChatResponse({ ...chatResponse(), message_id: "m9", revision: 4 })).toMatchObject({
      message_id: "m9",
      revision: 4,
    });
    const messages = [{ id: "m9", role: "assistant", content: "Olá", trace }];
    expect(parseSnapshot({ ...snapshot(), revision: 4, messages })).toMatchObject({
      revision: 4,
      messages: [{ id: "m9", trace }],
    });
  });

  it("um back-end que não os manda continua funcionando", () => {
    expect(parseChatResponse(oldResponse("authenticated"))).toMatchObject({
      message_id: null,
      revision: 0,
    });
  });
});

describe("back-end antigo, sem os campos novos", () => {
  it.each<[OrchestratorState, string | null]>([
    ["collecting_cpf", "cpf"],
    ["collecting_birthdate", "date"],
    ["credit_increase_flow", "amount"],
    ["interview_debts", "yes_no"],
    ["interview_confirm", "yes_no"],
    ["interview_employment", "employment"],
    ["exchange_from", "currency"],
    ["signup_cep", "cep"],
    ["authenticated", null],
    ["goodbye", null],
  ])("em %s deduz %s pelo estado", (state, expected) => {
    expect(parseChatResponse(oldResponse(state)).expects).toBe(expected);
  });

  it("a oferta vem de redirect_suggestion", () => {
    const offer = { redirect_suggestion: { should_redirect: true, target_agent: "interview" } };
    expect(parseChatResponse(oldResponse("authenticated", offer)).pending_offer).toEqual({
      intent: "interview",
    });
    const none = { redirect_suggestion: { should_redirect: false } };
    expect(parseChatResponse(oldResponse("authenticated", none)).pending_offer).toBeNull();
  });

  it("os demais campos viram nulos, e o idioma é o português que ele fala", () => {
    expect(parseChatResponse(oldResponse("authenticated"))).toMatchObject({
      locale: "pt-BR",
      proposed_action: null,
      decision: null,
      insight: null,
      trace: null,
      user_name: null,
    });
  });
});

describe("resposta que não é do contrato", () => {
  it.each([
    ["texto", "<html>Service waking up</html>"],
    ["nulo", null],
    ["lista", []],
    ["sem mensagem", { session_id: "S1", state: "welcome" }],
    ["sem sessão", { message: "oi", state: "welcome" }],
    ["mensagem com outro tipo", { session_id: "S1", state: "welcome", message: { text: "oi" } }],
  ])("%s vira um erro tipado, e não uma tela branca", (_name, body) => {
    expect(() => parseChatResponse(body)).toThrow(HttpError);
  });

  it("na retomada, uma mensagem malformada é descartada sem perder as outras", () => {
    const good = { role: "assistant" as const, content: "Olá" };
    const body = { ...snapshot(), messages: [good, null, { role: "system", content: "x" }, 7] };
    expect(parseSnapshot(body).messages).toEqual([{ ...good, decision: null, insight: null, trace: null }]);
  });

  it("o aviso de uma resposta volta na retomada quando a API o manda, e um sem frase não", () => {
    const insight = { code: "room", message: "You have room", action: null };
    const said = { role: "assistant" as const, content: "Olá", decision: null, trace: null };
    const body = { ...snapshot(), messages: [{ ...said, insight }, { ...said, insight: { code: 1 } }] };
    const messages = messagesFrom(parseSnapshot(body));
    expect(messages.map((message) => message.role === "assistant" && message.insight)).toEqual([
      insight,
      null,
    ]);
  });

  // Um 200 com o aviso sem frase derrubava a página inteira, e com ela a conversa.
  it.each([
    ["insight", {}],
    ["insight", { code: "room", message: null }],
    ["insight", { code: "room", message: { text: "oi" } }],
    ["proposed_action", {}],
    ["proposed_action", { id: 7 }],
    ["decision", { outcome: "approved" }],
    ["trace", []],
    ["pending_offer", {}],
  ])("%s incompleto (%j) é ignorado, e a resposta continua valendo", (field, value) => {
    const parsed = parseChatResponse({ ...chatResponse({ message: "Olá" }), [field]: value });
    expect(parsed).toMatchObject({ message: "Olá", [field]: null });
  });
});

describe("clientes de demonstração", () => {
  it.each([
    ["sem nome", { nome: null }],
    ["sem score", { score: null }],
    ["sem limite", { limite_atual: undefined }],
    ["com o teto em texto", { max_limit_for_score: "1000" }],
  ])("um cliente %s sai da lista, em vez de mostrar um valor inventado", (_name, fields) => {
    const body = {
      demo_mode: true,
      personas: [{ ...persona({ id: "torto" }), ...fields }, persona({ id: "bom" })],
    };
    expect(parsePersonas(body)?.personas.map(({ id }) => id)).toEqual(["bom"]);
  });
});
