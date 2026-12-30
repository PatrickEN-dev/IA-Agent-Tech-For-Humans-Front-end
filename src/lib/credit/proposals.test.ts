import { describe, expect, it } from "vitest";
import { chatResponse, decision, proposal } from "@/test/builders";
import type { FailureReason } from "@/lib/conversation/failure";
import type { ProposedAction } from "@/types/api";
import type { AssistantMessage, ChatMessage, UserMessage } from "@/types/chat";
import { proposalFor } from "./proposals";

const ACTION = proposal({ id: "a1" });

const answer = (id: string, fields: Partial<AssistantMessage> = {}): AssistantMessage => ({
  id,
  role: "assistant",
  content: "Resposta",
  timestamp: null,
  locale: "pt-BR",
  proposedAction: null,
  decision: null,
  insight: null,
  trace: null,
  ...fields,
});

const click = (
  decision: "confirm" | "reject",
  status: UserMessage["status"],
  failure: UserMessage["failure"] = null
): UserMessage => ({
  id: "click",
  role: "user",
  content: "Confirmar",
  timestamp: null,
  locale: "pt-BR",
  status,
  failure,
  action: { id: "a1", decision },
});

const conversation = (messages: ChatMessage[], proposed_action: ProposedAction | null) => ({
  messages,
  session: chatResponse({ proposed_action }),
});

const asked = answer("m1", { proposedAction: ACTION });
const approved = decision({ outcome: "approved", requested: 4500 });
const statusOf = (messages: ChatMessage[], open: ProposedAction | null) =>
  proposalFor(asked, conversation(messages, open))?.status;

describe("em que pé está a proposta", () => {
  it("aberta enquanto o servidor a mantém, mesmo depois de um envio que falhou", () => {
    expect(statusOf([asked], ACTION)).toBe("open");
    expect(statusOf([asked, click("confirm", "failed")], ACTION)).toBe("open");
  });

  it("sem resposta do servidor não dá para dizer que o clique não valeu", () => {
    const failed = (reason: FailureReason) =>
      click("confirm", "failed", { reason, detail: null, retryAfterSeconds: null });
    // `unavailable` é um erro do servidor, e `unexpected`, uma resposta que não deu para ler: nos
    // dois a mudança pode já ter sido gravada.
    for (const reason of ["timeout", "network", "starting", "unavailable", "unexpected"] as const) {
      expect(statusOf([asked, failed(reason)], ACTION)).toBe("unanswered");
    }
    expect(statusOf([asked, failed("rate_limited")], ACTION)).toBe("open");
  });

  it("um clique reenviado depois de outra pergunta também confirma", () => {
    const messages = [asked, answer("m2"), click("confirm", "sent"), answer("m3", { decision: approved })];
    expect(statusOf(messages, null)).toBe("confirmed");
  });

  it("enviando, enquanto a resposta não chega", () => {
    expect(statusOf([asked, click("confirm", "sending")], ACTION)).toBe("sending");
  });

  it("confirmada só quando a decisão existe, pelo botão ou por escrito", () => {
    const done = answer("m2", { decision: approved });
    expect(statusOf([asked, click("confirm", "sent"), done], null)).toBe("confirmed");
    expect(statusOf([asked, done], null)).toBe("confirmed");
  });

  it("confirmar uma proposta que venceu no servidor não conta como confirmada", () => {
    const fresh = { ...ACTION, id: "a2" };
    const expired = answer("m2", { proposedAction: fresh });
    expect(statusOf([asked, click("confirm", "sent"), expired], fresh)).toBe("closed");
  });

  it("a decisão de outro pedido não confirma este", () => {
    const other = answer("m2", { decision: decision({ requested: 90000 }) });
    expect(statusOf([asked, other], null)).toBe("closed");
  });

  it("recusada pelo botão", () => {
    expect(statusOf([asked, click("reject", "sent"), answer("m2")], null)).toBe("rejected");
  });

  it("a atualização de perfil termina em uma entrevista", () => {
    const profile = answer("m1", {
      proposedAction: { ...ACTION, type: "profile_update", current: null, proposed: null },
    });
    const done = answer("m2", { decision: decision({ kind: "interview", outcome: "scored" }) });
    expect(proposalFor(profile, conversation([profile, done], null))?.status).toBe("confirmed");
  });
});

describe("onde o card aparece", () => {
  it("só na resposta mais recente que traz a mesma proposta", () => {
    const again = answer("m2", { proposedAction: ACTION });
    const state = conversation([asked, again], ACTION);
    expect(proposalFor(asked, state)).toBeNull();
    expect(proposalFor(again, state)?.status).toBe("open");
  });

  it("uma proposta que chegou sem mensagem fica com a última resposta", () => {
    const [first, last] = [answer("m1"), answer("m2")];
    const state = conversation([first, last, click("confirm", "failed")], ACTION);
    expect(proposalFor(first, state)).toBeNull();
    expect(proposalFor(last, state)).toEqual({ action: ACTION, status: "open" });
  });

  it("sem proposta, nada", () => {
    expect(proposalFor(answer("m1"), conversation([answer("m1")], null))).toBeNull();
  });
});
