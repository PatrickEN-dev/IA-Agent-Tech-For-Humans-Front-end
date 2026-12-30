import { isUnreachable } from "@/lib/conversation/failure";
import type { ConversationState } from "@/lib/conversation/state";
import type { Decision, ProposedAction } from "@/types/api";
import type { AssistantMessage, ChatMessage } from "@/types/chat";

/**
 * - `open`: espera uma resposta do cliente.
 * - `sending`: a resposta está a caminho.
 * - `unanswered`: o clique saiu e o servidor não respondeu. Ele pode ter executado ou não.
 * - `confirmed`: a decisão existe. Só o servidor pode dizer isso, nunca o clique.
 * - `rejected`: o cliente recusou pelo botão.
 * - `closed`: não vale mais, por outro motivo (venceu no servidor, foi trocada por outra).
 */
export type ProposalStatus =
  | "open"
  | "sending"
  | "unanswered"
  | "confirmed"
  | "rejected"
  | "closed";

export interface Proposal {
  action: ProposedAction;
  status: ProposalStatus;
}

type Conversation = Pick<ConversationState, "messages" | "session">;

const DECISION_KIND: Record<ProposedAction["type"], Decision["kind"]> = {
  limit_increase: "limit_increase",
  limit_decrease: "limit_decrease",
  profile_update: "interview",
};

function isResultOf(decision: Decision | null, action: ProposedAction): boolean {
  if (decision?.kind !== DECISION_KIND[action.type]) return false;
  return action.type === "profile_update" || decision.requested === action.proposed;
}

function carries(message: ChatMessage, actionId: string): boolean {
  return message.role === "assistant" && message.proposedAction?.id === actionId;
}

/** A proposta que esta resposta deve desenhar, e em que pé ela está. */
export function proposalFor(
  message: AssistantMessage,
  { messages, session }: Conversation
): Proposal | null {
  const open = session.proposed_action;
  // Uma proposta pode chegar sem mensagem própria, como a de um agente externo entre dois turnos.
  // Sem lugar na conversa ela não teria botões, então fica com a última resposta.
  const isOrphan = open !== null && !messages.some((other) => carries(other, open.id));
  const isLastAnswer = messages.findLast((other) => other.role === "assistant") === message;
  const action = isOrphan && isLastAnswer ? open : message.proposedAction;
  if (!action) return null;

  // Enquanto a proposta está aberta, toda resposta a repete. O card acompanha a mais recente.
  const later = messages.slice(messages.indexOf(message) + 1);
  if (later.some((other) => carries(other, action.id))) return null;

  const click = messages.findLast((other) => other.role === "user" && other.action?.id === action.id);
  const answered = click?.role === "user" ? click : null;
  if (answered?.status === "sending") return { action, status: "sending" };
  if (open?.id === action.id) {
    const lost = answered?.failure && isUnreachable(answered.failure);
    return { action, status: lost ? "unanswered" : "open" };
  }

  // Um clique reenviado vai para o fim da conversa, e a resposta dele vem depois de outras.
  const since = messages.indexOf(answered ?? message);
  const next = messages.slice(since + 1).find((other) => other.role === "assistant");
  if (next?.role === "assistant" && isResultOf(next.decision, action)) {
    return { action, status: "confirmed" };
  }
  const refused = answered?.status === "sent" && answered.action?.decision === "reject";
  return { action, status: refused ? "rejected" : "closed" };
}
