import { HttpError } from "@/lib/http";
import type {
  AgentType,
  ChatResponse,
  ConversationStatus,
  Decision,
  Expects,
  Insight,
  Locale,
  OrchestratorState,
  PendingOffer,
  ProposedAction,
  RedirectAction,
  SessionSnapshot,
  SnapshotMessage,
  TurnTrace,
} from "@/types/api";
import { expectsFromState } from "./expectations";

/**
 * Fronteira entre a rede e o app: confere o que chegou e completa o que um back-end antigo não
 * manda.
 *
 * Um 200 com outra coisa dentro (página do proxy, portal de Wi-Fi) derrubava a tela inteira,
 * porque o texto da mensagem vinha `undefined`. Aqui isso vira um erro comum, com nova
 * tentativa, e a conversa continua.
 */

type Fields = Record<string, unknown>;

const EXPECTS: readonly Expects[] = [
  "cpf",
  "date",
  "cep",
  "name",
  "yes_no",
  "amount",
  "currency",
  "employment",
  "integer",
  "free_text",
];

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Objeto do contrato, ou `null` se ausente. O conteúdo é tipado pelo contrato, não conferido. */
function objectOrNull<T>(value: unknown): T | null {
  return isFields(value) ? (value as T) : null;
}

function requireText(fields: Fields, name: string): string {
  const value = fields[name];
  if (typeof value !== "string" || value === "") throw new HttpError("invalid_response");
  return value;
}

function parseLocale(value: unknown): Locale {
  // Quem não informa o idioma é o back-end antigo, que só fala português.
  return value === "en" ? "en" : "pt-BR";
}

function parseExpects(fields: Fields, state: OrchestratorState): Expects | null {
  if (!("expects" in fields)) return expectsFromState(state);
  return EXPECTS.find((known) => known === fields.expects) ?? null;
}

function parsePendingOffer(fields: Fields): PendingOffer | null {
  if ("pending_offer" in fields) return objectOrNull<PendingOffer>(fields.pending_offer);
  const redirect = objectOrNull<RedirectAction>(fields.redirect_suggestion);
  return redirect?.should_redirect ? { intent: redirect.target_agent ?? "unknown" } : null;
}

function parseStatus(fields: Fields): ConversationStatus {
  const state = requireText(fields, "state") as OrchestratorState;
  const actions = Array.isArray(fields.available_actions) ? fields.available_actions : [];

  return {
    session_id: requireText(fields, "session_id"),
    state,
    authenticated: fields.authenticated === true,
    locale: parseLocale(fields.locale),
    user_name: typeof fields.user_name === "string" ? fields.user_name : null,
    current_agent: (fields.current_agent as AgentType | undefined) ?? "triage",
    available_actions: actions.filter((action): action is string => typeof action === "string"),
    expects: parseExpects(fields, state),
    pending_offer: parsePendingOffer(fields),
    proposed_action: objectOrNull<ProposedAction>(fields.proposed_action),
  };
}

export function parseChatResponse(body: unknown): ChatResponse {
  if (!isFields(body)) throw new HttpError("invalid_response");
  return {
    ...parseStatus(body),
    message: requireText(body, "message"),
    decision: objectOrNull<Decision>(body.decision),
    insight: objectOrNull<Insight>(body.insight),
    trace: objectOrNull<TurnTrace>(body.trace),
  };
}

function isSnapshotMessage(value: unknown): value is SnapshotMessage {
  return (
    isFields(value) &&
    (value.role === "user" || value.role === "assistant") &&
    typeof value.content === "string"
  );
}

export function parseSnapshot(body: unknown): SessionSnapshot {
  if (!isFields(body)) throw new HttpError("invalid_response");
  const messages = Array.isArray(body.messages) ? body.messages : [];
  return { ...parseStatus(body), messages: messages.filter(isSnapshotMessage) };
}
