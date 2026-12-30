import type { ChatResponse, DemoPersona, SessionSnapshot, TurnTrace } from "@/types/api";

/** Objetos completos do contrato, para cada teste dizer só o que importa nele. */

export function chatResponse(overrides: Partial<ChatResponse> = {}): ChatResponse {
  return {
    session_id: "S1",
    message_id: null,
    message: "Olá! Qual é o seu CPF?",
    state: "collecting_cpf",
    authenticated: false,
    locale: "pt-BR",
    user_name: null,
    current_agent: "triage",
    available_actions: [],
    expects: "cpf",
    pending_offer: null,
    proposed_action: null,
    revision: 0,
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
    user_name,
    current_agent,
    available_actions: [],
    expects: null,
    pending_offer: null,
    proposed_action: null,
    revision: 0,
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
    data_nascimento: "1990-05-15",
    score: 315,
    limite_atual: 500,
    max_limit_for_score: 1000,
    perfil: "Score 315",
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
      { kind: "intent", label: "Intenção", detail: "ver o limite", ms: 0.4, status: "ok" },
      { kind: "llm", label: "Modelo", detail: "Não foi preciso", ms: null, status: "skipped" },
    ],
    llm: { calls: 0, model: null, input_tokens: 0, output_tokens: 0, cost_usd: 0 },
    policy_version: null,
    ...overrides,
  };
}
