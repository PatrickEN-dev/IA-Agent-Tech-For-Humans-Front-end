import type {
  ChatResponse,
  Decision,
  DemoPersona,
  ProposedAction,
  SessionSnapshot,
  SupportCase,
  TurnTrace,
} from "@/types/api";

/**
 * Objetos completos do contrato, para cada teste dizer só o que importa nele. São como a API os
 * manda de verdade: contract.test.ts compara cada um com as respostas gravadas.
 */

/** Todo registro diz de que país é. */
export const BRAZIL = { country: "BR", currency: "BRL" } as const;

/** Um back-end de antes dos países: os mesmos registros, sem estes campos. */
export const OLD_API = { country: undefined, currency: undefined, date_order: undefined };

/** Cada resposta tem o seu id: com um repetido, o app acha que já a mostrou. */
let sent = 0;

export function chatResponse(overrides: Partial<ChatResponse> = {}): ChatResponse {
  return {
    session_id: "S1",
    message_id: `m${(sent += 1)}`,
    message: "Olá! Qual é o seu CPF?",
    state: "collecting_cpf",
    authenticated: false,
    locale: "pt-BR",
    ...BRAZIL,
    date_order: "dmy",
    user_name: null,
    current_agent: "triage",
    available_actions: ["autenticar"],
    expects: "cpf",
    pending_offer: null,
    proposed_action: null,
    revision: 1,
    account: null,
    decision: null,
    insight: null,
    trace: null,
    ...overrides,
  };
}

export function snapshot(overrides: Partial<SessionSnapshot> = {}): SessionSnapshot {
  const { session_id, state, authenticated, locale, user_name, current_agent } = chatResponse();
  return {
    session_id,
    state,
    authenticated,
    locale,
    ...BRAZIL,
    date_order: "dmy",
    user_name,
    current_agent,
    available_actions: [],
    expects: null,
    pending_offer: null,
    proposed_action: null,
    revision: 1,
    account: null,
    messages: [],
    ...overrides,
  };
}

export function persona(overrides: Partial<DemoPersona> = {}): DemoPersona {
  return {
    id: "52998224725",
    nome: "Maria Helena Santos",
    primeiro_nome: "Maria",
    cpf: "52998224725",
    cpf_formatado: "529.982.247-25",
    document: "52998224725",
    document_formatted: "529.982.247-25",
    data_nascimento: "1990-05-15",
    score: 315,
    limite_atual: 500,
    max_limit_for_score: 1000,
    perfil:
      "Score 315, limite R$ 500,00, teto R$ 1.000,00: pedidos até R$ 1.000,00 são aprovados na hora; acima disso, negados e explicados",
    goal_code: "denied",
    ...BRAZIL,
    ...overrides,
  };
}

/** Camila pede R$ 4.500 com teto de R$ 5.000: aprovado assim que ela confirmar. */
export function proposal(overrides: Partial<ProposedAction> = {}): ProposedAction {
  return {
    ...BRAZIL,
    id: "acao-1",
    type: "limit_increase",
    current: 3000,
    proposed: 4500,
    expected_outcome: "approved",
    expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    origin: "chat",
    ...overrides,
  };
}

/** Maria pede R$ 15.000 com score 315: números e motivos que a política de verdade devolve. */
export function decision(overrides: Partial<Decision> = {}): Decision {
  return {
    ...BRAZIL,
    protocol: "BA-2026-7F3K9Q",
    kind: "limit_increase",
    outcome: "denied",
    requested: 15000,
    limit_before: 500,
    limit_after: 500,
    score_before: 315,
    score_after: 315,
    ceiling: 1000,
    review_limit: null,
    policy_version: "2027.1",
    rule_id: "R4-ABOVE-CEILING",
    decided_by: "policy",
    analyst_reason: null,
    origin: "chat",
    created_at: "2026-12-30T14:05:00.123456Z",
    reasons: [
      { code: "ABOVE_CEILING", text: "O valor passa do teto de R$ 1.000,00 do seu score, que é 315." },
      {
        code: "SCORE_BELOW_REVIEW_MINIMUM",
        text: "Um pedido acima do teto só vai direto para análise humana a partir do score 600.",
      },
    ],
    principal_reasons: [],
    factors: [],
    counterfactuals: [
      {
        code: "LOWER_AMOUNT",
        text: "Um pedido de até R$ 1.000,00 seria aprovado na hora.",
        reachable: true,
      },
      {
        code: "SCORE_FOR_APPROVAL",
        text: "Seria preciso um score de 700 (hoje é 315) para aprovar R$ 15.000,00 na hora. Nem a melhor entrevista possível chega lá: ela levaria seu score a 549.",
        reachable: false,
      },
    ],
    can_request_review: true,
    ...overrides,
  };
}

/** Um turno decidido por regra, sem modelo, em um cálculo de crédito. */
export function turnTrace(overrides: Partial<TurnTrace> = {}): TurnTrace {
  return {
    request_id: "req-1",
    locale: "pt-BR",
    total_ms: 3.2,
    decided_by: "rule",
    steps: [
      {
        kind: "intent",
        label: "Intenção lida por regra",
        detail: 'consultar o limite ("limite", "qual")',
        ms: null,
        status: "ok",
      },
      {
        kind: "llm",
        label: "Modelo de linguagem",
        detail: "Não foi preciso: as regras e o ponto da conversa bastaram",
        ms: null,
        status: "skipped",
      },
    ],
    llm: { calls: 0, model: null, input_tokens: 0, output_tokens: 0, cost_usd: 0 },
    policy_version: null,
    ...overrides,
  };
}

export function supportCase(overrides: Partial<SupportCase> = {}): SupportCase {
  return {
    protocol: "AT-2026-0001",
    kind: "security",
    opened_at: "2026-12-30T12:00:00Z",
    closed_at: null,
    ...overrides,
  };
}
