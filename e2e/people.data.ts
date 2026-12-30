import type {
  AgentAccess,
  ChatResponse,
  Decision,
  Locale,
  ReviewCase,
  SessionSnapshot,
} from "../src/types/api";
import type { MockApi } from "./fixtures";

/**
 * A história das telas em que outra parte age: Fernanda pede R$ 20.000 com teto de R$ 15.000, e
 * o pedido vai para uma pessoa. Os textos do servidor são os dos catálogos dele.
 */
const TEXT = {
  "pt-BR": {
    signedIn:
      "Você entrou como Fernanda Costa Ribeiro (cliente de demonstração).\nScore 680 · limite R$ 8.000,00",
    asked: "Seu pedido de R$ 20.000,00 foi para análise de uma pessoa. Protocolo BA-2026-4T8MZP.",
    approved: "Boa notícia: seu pedido foi aprovado. Seu limite agora é R$ 20.000,00.",
    proposal: "Um agente externo pediu um aumento para R$ 12.000,00. Você confirma?",
    reasons: [
      "O valor passa do teto de R$ 15.000,00 do seu score, que é 680.",
      "Com o seu score, pedidos de até R$ 22.500,00 vão para a análise de uma pessoa.",
    ],
    dossier: [
      ["Valor pedido", "R$ 20.000,00"],
      ["Limite no pedido", "R$ 8.000,00"],
      ["Score no pedido", "680 (base 680), teto R$ 15.000,00"],
      ["Você pode aprovar até", "R$ 45.000,00"],
      ["Entrevista", "Nenhuma: o score vem só do histórico"],
      ["Outros pedidos de aumento", "0 pedidos"],
    ],
  },
  en: {
    signedIn:
      "You're signed in as Fernanda Costa Ribeiro (demo customer).\nScore 680 · limit R$ 8,000.00",
    asked: "Your request for R$ 20,000.00 went to a person for review. Protocol BA-2026-4T8MZP.",
    approved: "Good news: your request was approved. Your limit is now R$ 20,000.00.",
    proposal: "An external agent asked for an increase to R$ 12,000.00. Do you confirm?",
    reasons: [
      "The amount is above R$ 15,000.00, the ceiling for your score of 680.",
      "With your score, requests up to R$ 22,500.00 go to a person for review.",
    ],
    dossier: [
      ["Amount requested", "R$ 20,000.00"],
      ["Limit at the time", "R$ 8,000.00"],
      ["Score at the time", "680 (base 680), ceiling R$ 15,000.00"],
      ["You can approve up to", "R$ 45,000.00"],
      ["Interview", "None: the score comes from history alone"],
      ["Other increase requests", "0 requests"],
    ],
  },
} satisfies Record<Locale, unknown>;

export const PROTOCOL = "BA-2026-4T8MZP";
const SESSION = "sessao-de-fernanda";

/** Fernanda dentro da API simulada: a conversa dela, o caso e o que cada parte faz com ele. */
export class Fernanda {
  readonly text: (typeof TEXT)[Locale];
  readonly pending: Decision;
  readonly openCase: ReviewCase;

  constructor(private readonly api: MockApi) {
    this.text = TEXT[api.locale];
    this.pending = {
      protocol: PROTOCOL,
      kind: "limit_increase",
      outcome: "pending_review",
      requested: 20000,
      limit_before: 8000,
      limit_after: 8000,
      score_before: 680,
      score_after: 680,
      ceiling: 15000,
      review_limit: 22500,
      policy_version: "2027.1",
      rule_id: "R3-REVIEW-BAND",
      decided_by: "policy",
      analyst_reason: null,
      origin: "chat",
      created_at: "2026-12-30T17:05:00Z",
      reasons: this.text.reasons.map((text, index) => ({ code: `R${index}`, text })),
      factors: [],
      counterfactuals: [],
      can_request_review: false,
    };
    this.openCase = {
      ...this.pending,
      customer_name: "Fernanda Costa Ribeiro",
      dossier: this.text.dossier.map(([label, value]) => ({ label, value })),
      authority: 45000,
    };
  }

  decided(outcome: "approved" | "denied", reason: string): ReviewCase {
    return {
      ...this.openCase,
      outcome,
      limit_after: outcome === "approved" ? 20000 : 8000,
      decided_by: "analyst",
      analyst_reason: reason,
    };
  }

  turn(overrides: Partial<ChatResponse> = {}): ChatResponse {
    return this.api.signedIn({
      session_id: SESSION,
      user_name: "Fernanda",
      account: "sandbox",
      message_id: "m1",
      message: this.text.signedIn,
      revision: 1,
      ...overrides,
    });
  }

  /** O que o servidor tem guardado. A última mensagem é sempre a mais nova. */
  history(
    extra: SessionSnapshot["messages"] = [],
    overrides: Partial<SessionSnapshot> = {}
  ): SessionSnapshot {
    const at = (minute: number) => `2026-12-30T17:0${minute}:00Z`;
    return this.api.snapshot(
      [
        { id: "m1", role: "assistant", content: this.text.signedIn, created_at: at(4) },
        { id: "u1", role: "user", content: "20 mil", created_at: at(5) },
        {
          id: "m2",
          role: "assistant",
          content: this.text.asked,
          created_at: at(5),
          decision: this.pending,
        },
        ...extra,
      ],
      {
        session_id: SESSION,
        user_name: "Fernanda",
        account: "sandbox",
        revision: 2 + extra.length,
        ...overrides,
      }
    );
  }

  approvedMessage(reason: string): SessionSnapshot["messages"][number] {
    return {
      id: "m3",
      role: "assistant",
      content: this.text.approved,
      created_at: "2026-12-30T17:09:00Z",
      decision: this.decided("approved", reason),
    };
  }

  /** Entra já com o pedido feito, como quem recarrega a página. */
  async resume(page: { addInitScript(script: () => void): Promise<unknown> }): Promise<void> {
    await page.addInitScript(() => sessionStorage.setItem("chat_session_id", "sessao-de-fernanda"));
    await this.api.reply("unified/session", this.history());
    await this.api.reply("review/cases", { items: [this.openCase] });
  }

  access(overrides: Partial<AgentAccess> = {}): AgentAccess {
    return {
      url: "https://banco-agil.example/mcp",
      scopes: ["read", "propose"],
      max_amount: 5000,
      suggested_max: 15000,
      expires_at: "2026-12-30T18:00:00Z",
      calls: [],
      ...overrides,
    };
  }
}
