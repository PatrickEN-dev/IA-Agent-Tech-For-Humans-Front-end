import type { Decision, SessionSnapshot } from "@/types/api";
import type { ChatMessage } from "@/types/chat";
import type { SessionView } from "./state";

/**
 * Junta à conversa da tela o que o servidor ganhou desde então. `null` quando nada mudou.
 *
 * Só entram respostas do assistente que vêm depois da última mensagem conhecida. As falas do
 * cliente nascem aqui, com um id que o servidor pode não repetir, e uma lista inteira sem nenhum id
 * conhecido não diz o que é novo: nos dois casos, juntar mostraria a mesma mensagem duas vezes.
 */
export function mergeSnapshot(
  current: { session: SessionView; messages: ChatMessage[] },
  snapshot: SessionSnapshot,
  incoming: ChatMessage[]
): ChatMessage[] | null {
  const { session, messages } = current;
  if (snapshot.revision < session.revision) return null;

  const known = new Set(messages.map((message) => message.id));
  const anchor = incoming.findLastIndex((message) => known.has(message.id));
  const unseen =
    anchor === -1
      ? []
      : incoming.slice(anchor + 1).filter((message) => message.role === "assistant");
  if (unseen.length === 0 && snapshot.revision === session.revision) return null;

  const merged = [...messages, ...unseen];
  // A proposta em aberto fica na última resposta, inclusive quando chegou sem uma fala nova.
  const last = merged.findLastIndex((message) => message.role === "assistant");
  // Uma mensagem dada como perdida, com a resposta dela logo abaixo, chegou ao servidor.
  const answered = unseen.length > 0 ? incoming[anchor].id : null;
  return merged.map((message, index) => {
    if (message.role === "assistant") {
      return index === last ? { ...message, proposedAction: snapshot.proposed_action } : message;
    }
    return message.id === answered ? { ...message, status: "sent", failure: null } : message;
  });
}

/**
 * Se uma decisão mais nova encerra um pedido que esperava uma pessoa.
 *
 * Reduzir o limite, ou conseguir na hora o mesmo valor ou mais, encerra o pedido no servidor sem
 * nenhuma mensagem sobre ele. Sem isto a tela o ofereceria ao analista para sempre.
 */
function closes(later: Decision, waiting: Decision): boolean {
  if (later.protocol === waiting.protocol) return true;
  if (later.outcome !== "approved") return false;
  return later.kind === "limit_decrease" || later.limit_after >= (waiting.requested ?? Infinity);
}

/** Id da última resposta sobre um pedido que ainda espera uma pessoa, ou `null` se não há nenhum. */
export function openCaseOf(messages: ChatMessage[]): string | null {
  let open: { id: string; decision: Decision } | null = null;
  for (const message of messages) {
    if (message.role !== "assistant" || !message.decision) continue;
    const { id, decision } = message;
    if (decision.outcome === "pending_review") open = { id, decision };
    else if (open && closes(decision, open.decision)) open = null;
  }
  return open?.id ?? null;
}
