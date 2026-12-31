import type {
  ChatResponse,
  ConversationStatus,
  SessionSnapshot,
  SnapshotMessage,
} from "@/types/api";
import type { AssistantMessage, ChatMessage } from "@/types/chat";
import type { SessionView } from "./state";

/** Do que o servidor manda para o que a tela guarda. */

/** Id de mensagem. `crypto.randomUUID` não existe fora de HTTPS, como em um teste na rede local. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function answerFrom(response: ChatResponse): AssistantMessage {
  return {
    id: response.message_id ?? newId(),
    role: "assistant",
    content: response.message,
    timestamp: new Date(),
    locale: response.locale,
    proposedAction: response.proposed_action,
    decision: response.decision,
    insight: response.insight,
    trace: response.trace,
  };
}

/** Horário informado pelo servidor. Um texto que não é data vale o mesmo que a falta dele. */
function parseTimestamp(value: string | undefined): Date | null {
  const date = new Date(value ?? NaN);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * As mensagens do atendimento atual. Entrar como um cliente de demonstração limpa a tela (ver
 * ConversationStore.enter), mas o servidor guarda também o que veio antes: sem este corte, a recarga
 * trazia de volta a saudação e a pergunta do CPF, para quem já tinha entrado.
 */
function sinceEntering({ messages }: SessionSnapshot): SnapshotMessage[] {
  const entered = messages.findLastIndex((message) => message.trace?.decided_by === "persona");
  return messages.slice(Math.max(0, entered));
}

export function messagesFrom(snapshot: SessionSnapshot): ChatMessage[] {
  const messages = sinceEntering(snapshot);
  const lastAnswer = messages.findLastIndex((message) => message.role === "assistant");

  return messages.map((message, index) => {
    const base = {
      id: message.id ?? newId(),
      content: message.content,
      timestamp: parseTimestamp(message.created_at),
      locale: message.locale ?? message.trace?.locale ?? snapshot.locale,
      restored: true as const,
    };
    if (message.role === "user") {
      return { ...base, role: "user", status: "sent", failure: null, action: null };
    }
    return {
      ...base,
      role: "assistant",
      // A proposta em aberto pertence à última resposta: é lá que o cliente a viu.
      proposedAction: index === lastAnswer ? snapshot.proposed_action : null,
      decision: message.decision ?? null,
      insight: message.insight ?? null,
      trace: message.trace ?? null,
    };
  });
}

export function sessionFrom(status: ConversationStatus): SessionView {
  return {
    session_id: status.session_id,
    state: status.state,
    authenticated: status.authenticated,
    locale: status.locale,
    user_name: status.user_name,
    current_agent: status.current_agent,
    available_actions: status.available_actions,
    expects: status.expects,
    pending_offer: status.pending_offer,
    proposed_action: status.proposed_action,
    revision: status.revision,
    account: status.account,
    country: status.country,
    currency: status.currency,
    date_order: status.date_order,
  };
}
