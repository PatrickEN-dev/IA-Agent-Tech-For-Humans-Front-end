import type { DecisionOutcome, SessionSnapshot } from "@/types/api";
import type { ChatMessage } from "@/types/chat";
import type { SessionView } from "./store";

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
  return merged.map((message, index) =>
    index === last && message.role === "assistant"
      ? { ...message, proposedAction: snapshot.proposed_action }
      : message
  );
}

/** Id da última resposta sobre um pedido que ainda espera uma pessoa, ou `null` se não há nenhum. */
export function openCaseOf(messages: ChatMessage[]): string | null {
  const latest = new Map<string, { id: string; outcome: DecisionOutcome }>();
  for (const message of messages) {
    if (message.role !== "assistant" || !message.decision) continue;
    const { protocol, outcome } = message.decision;
    latest.set(protocol, { id: message.id, outcome });
  }
  return [...latest.values()].findLast(({ outcome }) => outcome === "pending_review")?.id ?? null;
}
