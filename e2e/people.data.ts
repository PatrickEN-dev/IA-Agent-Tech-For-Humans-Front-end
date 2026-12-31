import { BRAZIL } from "../src/test/builders";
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
      "Você entrou como Fernanda Rodrigues Silva (cliente de demonstração).\nScore 720, limite R$ 8.000,00\n\nComo posso ajudar?\n- Consultar limite de crédito\n- Solicitar aumento de limite\n- Cotação de moedas\n- Atualizar perfil financeiro",
    asked:
      "Seu pedido de R$ 20.000,00 precisa da análise de uma pessoa, porque passa do que aprovo sozinho. Ele já está na fila do time de crédito, com o protocolo BA-2026-4T8MZP. Seu limite segue em R$ 8.000,00 até a resposta.\n\nPosso ajudar com mais alguma coisa?",
    approved:
      "Uma pessoa do time de crédito aprovou o seu pedido: seu limite passou de R$ 8.000,00 para R$ 20.000,00.",
    proposal: "Um agente externo pediu um aumento para R$ 12.000,00. Você confirma?",
    reasons: [
      {
        code: "ABOVE_CEILING",
        text: "O valor passa do teto de R$ 15.000,00 do seu score, que é 720.",
      },
      {
        code: "WITHIN_REVIEW_BAND",
        text: "Com o seu score, pedidos até R$ 22.500,00 vão para uma pessoa analisar.",
      },
    ],
    closed: {
      approved: {
        code: "ANALYST_APPROVED",
        text: "Uma pessoa do time de crédito analisou e aprovou o pedido.",
      },
      denied: {
        code: "ANALYST_REJECTED",
        text: "Uma pessoa do time de crédito analisou e não aprovou o pedido.",
      },
    },
    counterfactuals: [
      {
        code: "LOWER_AMOUNT",
        text: "Um pedido de até R$ 15.000,00 seria aprovado na hora.",
        reachable: true,
      },
      {
        code: "SCORE_FOR_APPROVAL",
        text: "Seria preciso um score de 800 (hoje é 720) para aprovar R$ 20.000,00 na hora. Nem a melhor entrevista possível chega lá: ela levaria seu score a 792.",
        reachable: false,
      },
    ],
    dossier: [
      { label: "Valor pedido", value: "R$ 20.000,00" },
      { label: "Limite no pedido", value: "R$ 8.000,00" },
      { label: "Score no pedido", value: "720 (base 720), teto R$ 15.000,00" },
      { label: "Você pode aprovar até", value: "R$ 45.000,00" },
      { label: "Entrevista", value: "Nenhuma: o score vem só do histórico" },
      { label: "Outros pedidos de aumento", value: "0 pedidos" },
    ],
  },
  en: {
    signedIn:
      "You're signed in as Fernanda Rodrigues Silva (demo customer).\nScore 720, limit R$ 8,000.00\n\nHow can I help?\n- Check your credit limit\n- Request a limit increase\n- Exchange rates\n- Update your financial profile",
    asked:
      "Your request for R$ 20,000.00 needs a person to look at it, because it is above what I can approve on my own. It is now in the credit team's queue, reference BA-2026-4T8MZP. Your limit stays at R$ 8,000.00 until they answer.\n\nCan I help with anything else?",
    approved:
      "A person on the credit team approved your request: your limit went from R$ 8,000.00 to R$ 20,000.00.",
    proposal: "An external agent asked for an increase to R$ 12,000.00. Do you confirm?",
    reasons: [
      {
        code: "ABOVE_CEILING",
        text: "The amount is above R$ 15,000.00, the ceiling for your score of 720.",
      },
      {
        code: "WITHIN_REVIEW_BAND",
        text: "With your score, requests up to R$ 22,500.00 go to a person for review.",
      },
    ],
    closed: {
      approved: {
        code: "ANALYST_APPROVED",
        text: "A person on the credit team reviewed the request and approved it.",
      },
      denied: {
        code: "ANALYST_REJECTED",
        text: "A person on the credit team reviewed the request and did not approve it.",
      },
    },
    counterfactuals: [
      {
        code: "LOWER_AMOUNT",
        text: "A request for up to R$ 15,000.00 would be approved right away.",
        reachable: true,
      },
      {
        code: "SCORE_FOR_APPROVAL",
        text: "It would take a score of 800 (it is 720 today) to approve R$ 20,000.00 right away. Even the best possible interview falls short: it would bring your score to 792.",
        reachable: false,
      },
    ],
    dossier: [
      { label: "Amount requested", value: "R$ 20,000.00" },
      { label: "Limit at the time", value: "R$ 8,000.00" },
      { label: "Score at the time", value: "720 (base 720), ceiling R$ 15,000.00" },
      { label: "You can approve up to", value: "R$ 45,000.00" },
      { label: "Interview", value: "None: the score comes from history alone" },
      { label: "Other increase requests", value: "0 requests" },
    ],
  },
} satisfies Record<Locale, unknown>;

export const PROTOCOL = "BA-2026-4T8MZP";
export const FULL_NAME = "Fernanda Rodrigues Silva";
/** A linha do dossiê que diz até quanto a pessoa pode aprovar. */
const AUTHORITY_ROW = 3;
const SESSION = "sessao-de-fernanda";
/** O que toda mensagem guardada traz, mesmo sem ter o que dizer ali. */
const SAID = { role: "assistant", decision: null, trace: null } as const;

/** Fernanda dentro da API simulada: a conversa dela, o caso e o que cada parte faz com ele. */
export class Fernanda {
  readonly text: (typeof TEXT)[Locale];
  readonly pending: Decision;
  readonly openCase: ReviewCase;

  constructor(private readonly api: MockApi) {
    this.text = TEXT[api.locale];
    this.pending = {
      ...BRAZIL,
      protocol: PROTOCOL,
      kind: "limit_increase",
      outcome: "pending_review",
      requested: 20000,
      limit_before: 8000,
      limit_after: 8000,
      score_before: 720,
      score_after: 720,
      ceiling: 15000,
      review_limit: 22500,
      policy_version: "2027.1",
      rule_id: "R2-REVIEW-BAND",
      decided_by: "policy",
      analyst_reason: null,
      origin: "chat",
      created_at: "2026-12-30T17:05:00Z",
      reasons: this.text.reasons,
      principal_reasons: [],
      factors: [],
      counterfactuals: this.text.counterfactuals,
      can_request_review: false,
    };
    this.openCase = {
      ...this.pending,
      customer_name: FULL_NAME,
      dossier: this.text.dossier,
      authority: 45000,
    };
  }

  /** O que a decisão de uma pessoa muda no pedido. */
  private verdict(outcome: "approved" | "denied", analyst_reason: string) {
    return {
      outcome,
      limit_after: outcome === "approved" ? 20000 : 8000,
      decided_by: "analyst" as const,
      analyst_reason,
      reasons: [...this.text.reasons, this.text.closed[outcome]],
      counterfactuals: outcome === "approved" ? [] : this.text.counterfactuals,
    };
  }

  decided(outcome: "approved" | "denied", reason: string): ReviewCase {
    return {
      ...this.openCase,
      ...this.verdict(outcome, reason),
      // Decidido o caso, a alçada de quem decidiu já não interessa.
      dossier: this.text.dossier.filter((_, index) => index !== AUTHORITY_ROW),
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
    overrides: Partial<SessionSnapshot> = {},
  ): SessionSnapshot {
    const at = (minute: number) => `2026-12-30T17:0${minute}:00Z`;
    return this.api.snapshot(
      [
        { ...SAID, id: "m1", content: this.text.signedIn, created_at: at(4) },
        { ...SAID, id: "u1", role: "user", content: "20 mil", created_at: at(5) },
        { ...SAID, id: "m2", content: this.text.asked, created_at: at(5), decision: this.pending },
        ...extra,
      ],
      {
        session_id: SESSION,
        user_name: "Fernanda",
        account: "sandbox",
        revision: 2 + extra.length,
        ...overrides,
      },
    );
  }

  approvedMessage(reason: string): SessionSnapshot["messages"][number] {
    return {
      ...SAID,
      id: "m3",
      content: this.text.approved,
      created_at: "2026-12-30T17:09:00Z",
      // A conversa recebe a decisão, e não o dossiê: esse só quem analisa vê.
      decision: { ...this.pending, ...this.verdict("approved", reason) },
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
      ...BRAZIL,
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
