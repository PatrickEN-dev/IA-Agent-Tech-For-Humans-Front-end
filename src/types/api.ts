/**
 * Contrato HTTP com o back-end (CONTRACT.md, seções 4 e 6).
 *
 * Os nomes são os da API, sem tradução para camelCase: assim uma busca por `proposed_action`
 * encontra os dois lados. O que um back-end antigo ainda não manda é completado em
 * lib/conversation/wire.ts, e daqui para dentro nenhum campo é opcional sem motivo.
 */

export type Locale = "pt-BR" | "en";

/** O país da conta, que não depende do idioma da tela. */
export type Country = "BR" | "US";
export type Currency = "BRL" | "USD";

/** A ordem do dia e do mês. É da última pergunta, e não do idioma, que pode mudar antes da resposta. */
export type DateOrder = "dmy" | "mdy";

/** De que país é um registro. Um back-end antigo não manda, e aí é o Brasil. */
export interface FromCountry {
  country?: Country;
  currency?: Currency;
}

// ---------------------------------------------------------------- conversa

export type OrchestratorState =
  /** Só daqui: o ponto de partida da tela, antes da primeira resposta. A API nunca o manda. */
  | "welcome"
  | "collecting_cpf"
  | "collecting_birthdate"
  | "authenticated"
  | "credit_flow"
  | "credit_increase_flow"
  | "interview_income"
  | "interview_employment"
  | "interview_expenses"
  | "interview_dependents"
  | "interview_debts"
  | "interview_confirm"
  | "exchange_from"
  | "exchange_to"
  | "signup_name"
  | "signup_birthdate"
  | "signup_cpf"
  | "signup_cep"
  | "goodbye";

export type AgentType = "triage" | "credit" | "interview" | "exchange";

/** O tipo de resposta que o assistente está esperando. Define teclado, máscara e atalhos. */
export type Expects =
  | "cpf"
  | "date"
  | "cep"
  /** Estes dois só vêm em uma sessão americana, no lugar do CPF e do CEP. */
  | "customer_id"
  | "state"
  | "name"
  | "yes_no"
  | "amount"
  | "currency"
  | "employment"
  | "integer"
  | "free_text";

/**
 * De quem é a conta em uso: a cópia particular de uma persona, ou a criada pelo visitante no
 * cadastro. Só com ela a interface oferece reiniciar, baixar e apagar.
 */
export type AccountKind = "sandbox" | "signup";

export interface PendingOffer {
  intent: string;
}

export interface Insight {
  code: string;
  message: string;
  action: string | null;
}

export interface RedirectAction {
  should_redirect: boolean;
  target_agent?: string | null;
  reason?: string | null;
  suggested_action?: string | null;
}

/** Os campos que descrevem em que ponto a conversa está, comuns a cada turno e à retomada. */
export interface ConversationStatus extends FromCountry {
  session_id: string;
  state: OrchestratorState;
  authenticated: boolean;
  /** Idioma em que o assistente respondeu, que pode não ser o da interface. */
  locale: Locale;
  user_name: string | null;
  current_agent: AgentType;
  available_actions: string[];
  expects: Expects | null;
  pending_offer: PendingOffer | null;
  proposed_action: ProposedAction | null;
  /** Cresce a cada mudança da sessão. Diz qual de duas respostas é a mais recente. */
  revision: number;
  /** `null` sem cliente identificado, ou em um back-end que ainda não isola os visitantes. */
  account: AccountKind | null;
  /** Ausente em um back-end antigo, que só lê o dia primeiro. */
  date_order?: DateOrder;
}

/**
 * Resposta de um turno.
 *
 * A API também devolve `token` no turno do login. Ele fica fora do tipo de propósito: o chat
 * não o usa, e o que não tem nome aqui não acaba guardado no navegador.
 */
export interface ChatResponse extends ConversationStatus {
  /** O mesmo id que a mensagem tem na retomada. `null` em um back-end que ainda não o manda. */
  message_id: string | null;
  message: string;
  decision: Decision | null;
  insight: Insight | null;
  trace: TurnTrace | null;
}

export interface SnapshotMessage {
  role: "user" | "assistant";
  content: string;
  id?: string;
  /** ISO 8601. Sem ele a interface não mostra horário, em vez de mostrar o da recarga. */
  created_at?: string;
  locale?: Locale;
  decision?: Decision | null;
  insight?: Insight | null;
  trace?: TurnTrace | null;
}

/** GET /api/unified/session: o que permite continuar a conversa depois de recarregar a página. */
export interface SessionSnapshot extends ConversationStatus {
  messages: SnapshotMessage[];
}

// ---------------------------------------------------------------- ações e decisões

/** O resultado que um pedido de crédito pode ter. */
export type CreditOutcome = "approved" | "already_covered" | "pending_review" | "denied";

/** `scored` e `recorded_only` são da entrevista: contou para o score, ou só ficou registrada. */
export type DecisionOutcome = CreditOutcome | "scored" | "recorded_only";
export type ActionDecision = "confirm" | "reject";

export interface ProposedAction extends FromCountry {
  id: string;
  type: "limit_increase" | "limit_decrease" | "profile_update";
  current: number | null;
  proposed: number | null;
  expected_outcome: Exclude<CreditOutcome, "already_covered"> | null;
  expires_at: string;
  origin: "chat" | "external_agent";
}

export interface DecisionFactor {
  code: string;
  label: string;
  points: number;
  max_points: number;
}

export interface Counterfactual {
  code: string;
  text: string;
  reachable: boolean;
}

export interface Decision extends FromCountry {
  protocol: string;
  kind: "limit_increase" | "limit_decrease" | "interview";
  outcome: DecisionOutcome;
  requested: number | null;
  limit_before: number;
  limit_after: number;
  score_before: number;
  score_after: number;
  ceiling: number;
  /** Até onde o pedido iria direto para uma pessoa. `null` se este score não dá esse caminho. */
  review_limit?: number | null;
  policy_version: string;
  rule_id: string;
  decided_by: "policy" | "analyst";
  analyst_reason: string | null;
  origin: "chat" | "api" | "external_agent";
  created_at: string;
  reasons: { code: string; text: string }[];
  /**
   * Os fatores que mais pesaram contra, do maior para o menor. Só em uma recusa do sistema a uma conta
   * americana: lá "não atingiu o score" não basta como motivo.
   */
  principal_reasons?: { code: string; label: string }[];
  factors: DecisionFactor[];
  counterfactuals: Counterfactual[];
  can_request_review: boolean;
}

export interface ReviewCase extends Decision {
  customer_name: string;
  dossier: { label: string; value: string }[];
  /** O maior valor que a alçada de quem analisa cobre hoje. Sem ele, quem avisa é o 409. */
  authority?: number;
}

export interface ReviewCaseRequest {
  decision: "approve" | "reject";
  reason: string;
}

/** `detail.code` dos erros 409 da análise. */
export type ReviewErrorCode = "already_decided" | "above_authority";

/** O tipo de trabalho, nos códigos de cada país. A API recusa com 422 o código do outro. */
export type Employment =
  | "CLT"
  | "FORMAL"
  | "PUBLICO"
  | "APOSENTADO"
  | "AUTONOMO"
  | "MEI"
  | "DESEMPREGADO"
  | "FULL_TIME"
  | "PART_TIME"
  | "SELF_EMPLOYED"
  | "RETIRED"
  | "OTHER_INCOME"
  | "NO_INCOME";

/** Corpo de POST /api/credit/simulate. `profile` usa os nomes da entrevista no back-end. */
export interface SimulationRequest {
  requested_limit?: number;
  profile?: {
    renda_mensal: number;
    tipo_emprego: Employment;
    despesas: number;
    /** Ausente em uma conta americana: lá ninguém pergunta, e a API recusa a resposta com 422. */
    num_dependentes?: number;
    tem_dividas: boolean;
  };
}

export interface Simulation extends FromCountry {
  score_now: number;
  score_after: number;
  ceiling_now: number;
  ceiling_after: number;
  /** Como em `Decision`, já com o score da simulação. */
  review_limit?: number | null;
  outcome: CreditOutcome | null;
  factors: DecisionFactor[];
  next_band: { score: number; limit: number; points_missing: number } | null;
  best_case: { score: number; ceiling: number };
  counterfactuals: Counterfactual[];
}

// ---------------------------------------------------------------- bastidores

export interface TraceStep {
  kind: "intent" | "transition" | "policy" | "tool" | "llm" | "guard";
  label: string;
  detail: string;
  ms: number | null;
  status: "ok" | "skipped" | "rejected" | "error";
}

export interface TurnTrace {
  request_id: string;
  locale: Locale;
  total_ms: number;
  decided_by: "rule" | "model" | "cache" | "state" | "button" | "persona";
  steps: TraceStep[];
  llm: {
    calls: number;
    model: string | null;
    input_tokens: number;
    output_tokens: number;
    cost_usd: number;
  };
  policy_version: string | null;
}

export interface Metrics {
  window: number;
  turns: number;
  decided_by: Record<string, number>;
  p50_ms: number;
  p95_ms: number;
  llm_calls: number;
  llm_cost_usd: number;
  guard: { passed: number; rejected: number };
  uptime_s: number;
  version: string;
  commit: string | null;
  model: string | null;
  breaker: "closed" | "open" | "half_open" | "disabled";
}

export interface GuardVerdict {
  status: "not_run" | "passed" | "rejected";
  violations: { rule: string; excerpt: string }[];
}

export interface GuardLabScenarios {
  scenarios: { id: string; technical: string }[];
}

export interface GuardLabRequest {
  scenario_id: string;
  rewrite: string;
  locale?: Locale;
  country?: Country;
}

export interface GuardLabResult {
  verdict: GuardVerdict;
  delivered: string;
}

// ---------------------------------------------------------------- demonstração

/** Cliente pronto para entrar em um clique, montado pelo back-end a partir do seed. */
export interface DemoPersona extends FromCountry {
  id: string;
  nome: string;
  primeiro_nome: string;
  /** A chave da conta. Em um cliente americano os dois repetem `document`, apesar do nome. */
  cpf: string;
  cpf_formatado: string;
  document?: string;
  document_formatted?: string;
  data_nascimento: string;
  score: number;
  limite_atual: number;
  max_limit_for_score: number;
  perfil: string;
  /** O que este cliente mostra, em um código que não depende da frase de `perfil`. */
  goal_code?: "denied" | "review" | "approved" | "at_ceiling";
}

export interface DemoPersonasResponse {
  demo_mode: boolean;
  signup_enabled: boolean;
  aviso: string;
  personas: DemoPersona[];
}

// ---------------------------------------------------------------- dados do visitante

/** Um item de `support_cases` em GET /api/me/data. */
export interface SupportCase {
  protocol: string;
  /** Um relato de roubo ou fraude, ou um pedido para falar com uma pessoa. */
  kind: "security" | "handoff";
  opened_at: string;
  /** `null` enquanto o caso está aberto. */
  closed_at: string | null;
}

// ---------------------------------------------------------------- agente de fora

/** O que um agente de fora pode fazer com o token. Nenhum escopo confirma nada. */
export type AgentScope = "read" | "propose";

export interface AgentCall {
  tool: string;
  at: string;
  outcome: "ok" | "refused" | "error";
}

/**
 * GET, POST e DELETE /api/agent-access.
 *
 * Sem acesso ativo, o GET responde 200 com `expires_at: null`. Um 404 diz que o servidor não
 * oferece o recurso, e a interface nem o menciona.
 */
export interface AgentAccess extends FromCountry {
  /** Só vem na resposta do POST. O servidor guarda apenas o hash. */
  token?: string;
  url: string;
  scopes: AgentScope[];
  max_amount: number | null;
  /** O maior aumento que passaria hoje, para começar o campo do valor máximo. */
  suggested_max: number | null;
  expires_at: string | null;
  calls: AgentCall[];
}

export interface AgentAccessRequest {
  max_amount: number;
}
