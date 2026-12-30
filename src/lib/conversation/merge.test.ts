import { describe, expect, it } from "vitest";
import { chatResponse, decision, snapshot } from "@/test/builders";
import type { ProposedAction } from "@/types/api";
import type { AssistantMessage, ChatMessage, UserMessage } from "@/types/chat";
import { mergeSnapshot, openCaseOf } from "./merge";

const PROPOSAL = { id: "acao-9", origin: "external_agent" } as ProposedAction;

const answer = (id: string, overrides: Partial<AssistantMessage> = {}): AssistantMessage => ({
  id,
  role: "assistant",
  content: id,
  timestamp: null,
  locale: "pt-BR",
  proposedAction: null,
  decision: null,
  insight: null,
  trace: null,
  ...overrides,
});
const said = (id: string): UserMessage => ({
  id,
  role: "user",
  content: id,
  timestamp: null,
  locale: "pt-BR",
  status: "sent",
  failure: null,
  action: null,
});

const session = (revision: number) => chatResponse({ revision });
const ids = (messages: ChatMessage[] | null) => messages?.map((message) => message.id);

describe("juntar o que o servidor ganhou", () => {
  it("acrescenta só as respostas depois da última conhecida, sem repetir a fala do cliente", () => {
    const messages = [answer("m1"), said("id-daqui"), answer("m2")];
    const incoming = [answer("m1"), said("id-de-la"), answer("m2"), answer("m3")];
    const merged = mergeSnapshot({ session: session(2), messages }, snapshot({ revision: 3 }), incoming);
    expect(ids(merged)).toEqual(["m1", "id-daqui", "m2", "m3"]);
  });

  it("não mexe em nada quando não há novidade", () => {
    const messages = [answer("m1")];
    expect(
      mergeSnapshot({ session: session(2), messages }, snapshot({ revision: 2 }), messages)
    ).toBeNull();
  });

  it("descarta uma foto mais velha que a tela", () => {
    const messages = [answer("m1")];
    const incoming = [answer("m1"), answer("m0")];
    expect(
      mergeSnapshot({ session: session(5), messages }, snapshot({ revision: 4 }), incoming)
    ).toBeNull();
  });

  it("sem nenhum id em comum, não arrisca mostrar a conversa duas vezes", () => {
    const merged = mergeSnapshot(
      { session: session(1), messages: [answer("a")] },
      snapshot({ revision: 1 }),
      [answer("x"), answer("y")]
    );
    expect(merged).toBeNull();
  });

  it("uma mensagem dada como perdida, cuja resposta chegou, deixa de pedir reenvio", () => {
    const failure = { reason: "timeout", detail: null, retryAfterSeconds: null } as const;
    const lost: UserMessage = { ...said("u1"), status: "failed", failure };
    const merged = mergeSnapshot(
      { session: session(1), messages: [answer("m1"), lost] },
      snapshot({ revision: 3 }),
      [answer("m1"), said("u1"), answer("m2")]
    );
    expect(merged).toMatchObject([{ id: "m1" }, { status: "sent", failure: null }, { id: "m2" }]);
  });

  it("põe na última resposta a proposta que chegou sem fala nova", () => {
    const merged = mergeSnapshot(
      { session: session(1), messages: [answer("m1"), answer("m2")] },
      snapshot({ revision: 2, proposed_action: PROPOSAL }),
      [answer("m1"), answer("m2")]
    );
    expect(merged).toMatchObject([{ proposedAction: null }, { proposedAction: PROPOSAL }]);
  });
});

describe("pedido em aberto", () => {
  const waiting = decision({ outcome: "pending_review" });

  it("é a última resposta sobre o pedido que espera uma pessoa", () => {
    const messages = [answer("m1", { decision: waiting }), answer("m2", { decision: waiting })];
    expect(openCaseOf(messages)).toBe("m2");
  });

  it("fecha quando chega a decisão do mesmo protocolo, e outro pedido não o fecha", () => {
    const other = answer("m2", { decision: decision({ protocol: "BA-2026-OUTRO1" }) });
    const closed = answer("m3", { decision: decision({ outcome: "approved" }) });
    expect(openCaseOf([answer("m1", { decision: waiting }), other])).toBe("m1");
    expect(openCaseOf([answer("m1", { decision: waiting }), other, closed])).toBeNull();
  });

  it.each([
    ["uma redução encerra o pedido", { kind: "limit_decrease", limit_after: 300 }, null],
    ["o mesmo valor aprovado na hora encerra", { limit_after: 15000 }, null],
    ["um aumento menor não encerra", { limit_after: 1000 }, "m1"],
  ] as const)("%s, sem mensagem sobre ele", (_, changes, expected) => {
    const later = decision({ protocol: "BA-2026-OUTRO1", outcome: "approved", ...changes });
    const messages = [answer("m1", { decision: waiting }), answer("m2", { decision: later })];
    expect(openCaseOf(messages)).toBe(expected);
  });
});
