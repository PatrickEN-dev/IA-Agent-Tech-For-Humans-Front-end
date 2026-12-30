import { readableTrace } from "@/lib/demo/trace";
import type { Decision } from "@/types/api";
import type { ChatMessage } from "@/types/chat";
import type { ConversationState, SessionView } from "./store";

export type ConnectionStatus = "connecting" | "online" | "offline";

/** Presente em `available_actions` enquanto uma coleta de dados está aberta. */
export const CANCEL_ACTION = "cancelar";

/** O estado do canal pela última chamada feita, e não só pela primeira. */
export function connectionOf(state: ConversationState): ConnectionStatus {
  if (!state.browserOnline || !state.reachable || state.phase === "failed") return "offline";
  return state.phase === "ready" ? "online" : "connecting";
}

export function isFlowOpen(session: SessionView): boolean {
  return session.available_actions.includes(CANCEL_ACTION);
}

/** Se há bastidores para mostrar. Fora do modo demo o back-end nunca manda. */
export function hasTrace(messages: ChatMessage[]): boolean {
  return messages.some(
    (message) => message.role === "assistant" && readableTrace(message.trace) !== null
  );
}

export function lastDecisionOf(messages: ChatMessage[]): Decision | null {
  const decided = messages.findLast((message) => message.role === "assistant" && message.decision);
  return decided?.role === "assistant" ? decided.decision : null;
}

/** Protocolo da última decisão, que dá para consultar na API. Sem decisão, não há protocolo. */
export function lastProtocolOf(messages: ChatMessage[]): string | null {
  return lastDecisionOf(messages)?.protocol ?? null;
}

/**
 * Ninguém se identificou nem escreveu nada ainda: é a vez da tela inicial, e não da conversa.
 *
 * Sem o modo demo não há o que escolher, e quem recarrega no meio de uma conversa espera por ela.
 */
export function isAtTheDoor({ phase, session, messages, ...state }: ConversationState): boolean {
  if (state.demoStatus === "off") return false;
  if (phase !== "ready") return !state.resuming;
  if (session.authenticated || messages.some((message) => message.role === "user")) return false;
  return session.state === "welcome" || session.state === "collecting_cpf";
}
