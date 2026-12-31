import { fromCountry } from "@/lib/country/parse";
import { parseDecision, parseProposedAction } from "@/lib/credit/parse";
import { isFields, textOrNull, type Fields } from "@/lib/fields";
import { HttpError } from "@/lib/http";
import type {
  AgentType,
  ChatResponse,
  ConversationStatus,
  DateOrder,
  DemoPersona,
  DemoPersonasResponse,
  Expects,
  Insight,
  Locale,
  OrchestratorState,
  PendingOffer,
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

const EXPECTS: readonly Expects[] = [
  "cpf",
  "date",
  "cep",
  "customer_id",
  "state",
  "name",
  "yes_no",
  "amount",
  "currency",
  "employment",
  "integer",
  "free_text",
];

const DATE_ORDERS: readonly DateOrder[] = ["dmy", "mdy"];

/**
 * Objeto do contrato, ou `null` se ausente.
 *
 * `essential` é o campo de texto sem o qual ele não serve para nada: um aviso sem frase derrubava a
 * página. O resto é tipado pelo contrato, e não conferido.
 */
function objectOrNull<T>(value: unknown, essential: keyof T & string): T | null {
  return isFields(value) && textOrNull(value[essential]) !== null ? (value as T) : null;
}

function requireText(fields: Fields, name: string): string {
  const value = textOrNull(fields[name]);
  if (value === null) throw new HttpError("invalid_response");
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
  if ("pending_offer" in fields) return objectOrNull<PendingOffer>(fields.pending_offer, "intent");
  const redirect = fields.redirect_suggestion as RedirectAction | null | undefined;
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
    // Os três ficam vazios em um back-end antigo: é assim que se sabe que ele só conhece o Brasil.
    ...fromCountry(fields),
    date_order: DATE_ORDERS.find((known) => known === fields.date_order),
    user_name: textOrNull(fields.user_name),
    current_agent: (fields.current_agent as AgentType | undefined) ?? "triage",
    available_actions: actions.filter((action): action is string => typeof action === "string"),
    expects: parseExpects(fields, state),
    pending_offer: parsePendingOffer(fields),
    proposed_action: parseProposedAction(fields.proposed_action),
    // Sem o campo, toda resposta vale como a mais recente, que é como o back-end antigo funciona.
    revision: typeof fields.revision === "number" ? fields.revision : 0,
    account: fields.account === "sandbox" || fields.account === "signup" ? fields.account : null,
  };
}

export function parseChatResponse(body: unknown): ChatResponse {
  if (!isFields(body)) throw new HttpError("invalid_response");
  return {
    ...parseStatus(body),
    message_id: textOrNull(body.message_id),
    message: requireText(body, "message"),
    decision: parseDecision(body.decision),
    insight: objectOrNull<Insight>(body.insight, "message"),
    trace: objectOrNull<TurnTrace>(body.trace, "request_id"),
  };
}

function parseSnapshotMessage(value: unknown): SnapshotMessage | null {
  if (!isFields(value) || typeof value.content !== "string") return null;
  if (value.role !== "user" && value.role !== "assistant") return null;
  return {
    ...(value as unknown as SnapshotMessage),
    decision: parseDecision(value.decision),
    insight: objectOrNull<Insight>(value.insight, "message"),
    trace: objectOrNull<TurnTrace>(value.trace, "request_id"),
  };
}

export function parseSnapshot(body: unknown): SessionSnapshot {
  if (!isFields(body)) throw new HttpError("invalid_response");
  const messages = Array.isArray(body.messages) ? body.messages : [];
  return {
    ...parseStatus(body),
    messages: messages.map(parseSnapshotMessage).filter((message) => message !== null),
  };
}

/** Sem o nome ou um dos números, o cartão dele mostraria "R$ 0,00", que é um valor inventado. */
function parsePersona(value: unknown): DemoPersona | null {
  const persona = objectOrNull<DemoPersona>(value, "id");
  if (!persona || !textOrNull(persona.nome) || !textOrNull(persona.primeiro_nome)) return null;
  const numbers = [persona.score, persona.limite_atual, persona.max_limit_for_score];
  return numbers.every(Number.isFinite) ? { ...persona, ...fromCountry(persona) } : null;
}

/** Os clientes de demonstração, ou `null` se o back-end não está no modo demo. */
export function parsePersonas(body: unknown): DemoPersonasResponse | null {
  if (!isFields(body) || body.demo_mode !== true || !Array.isArray(body.personas)) return null;
  return {
    demo_mode: true,
    signup_enabled: body.signup_enabled === true,
    aviso: textOrNull(body.aviso) ?? "",
    personas: body.personas.map(parsePersona).filter((persona) => persona !== null),
  };
}
