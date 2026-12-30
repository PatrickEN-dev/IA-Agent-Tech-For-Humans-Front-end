import { parseProposedAction } from "@/lib/credit/parse";
import { isFields } from "@/lib/fields";
import type { ActionDecision, Locale, ProposedAction } from "@/types/api";
import type { ChatMessage, UserMessage } from "@/types/chat";

/**
 * O clique em Confirmar ou Agora não, e o cartão em que ele foi dado.
 *
 * Para o servidor o clique é uma ação, e não uma frase, e uma proposta respondida deixa de existir. A
 * conversa que ele devolve na recarga pula da pergunta para a resposta: quem recarregava via o limite
 * mudar sem ter dito nada, e o cartão que dizia "Confirmado por você" sumia. Os dois ficam nesta aba,
 * presos à resposta que o clique recebeu, e somem com o atendimento. Não há neles nome, CPF nem token.
 */
export interface Click {
  /** A resposta que o clique recebeu: o balão volta logo acima dela. */
  answerId: string;
  id: string;
  /** O texto do botão, no idioma em que ele estava. */
  content: string;
  decision: ActionDecision;
  proposal: ProposedAction;
  locale: Locale;
  at: string;
}

export interface ClickStorage {
  get(): Click[];
  set(clicks: Click[]): void;
}

export const NO_CLICKS: ClickStorage = { get: () => [], set: () => {} };

function isClick(value: unknown): value is Click {
  return (
    isFields(value) &&
    [value.answerId, value.id, value.content].every((text) => typeof text === "string") &&
    (value.decision === "confirm" || value.decision === "reject") &&
    parseProposedAction(value.proposal) !== null &&
    (value.locale === "pt-BR" || value.locale === "en") &&
    typeof value.at === "string" &&
    !Number.isNaN(Date.parse(value.at))
  );
}

/** O que está guardado no navegador pode ser de outra versão do app. */
export function parseClicks(saved: string | null): Click[] {
  if (!saved) return [];
  try {
    const clicks: unknown = JSON.parse(saved);
    return Array.isArray(clicks) ? clicks.filter(isClick) : [];
  } catch {
    return [];
  }
}

function bubbleOf({ id, content, decision, proposal, locale, at }: Click): UserMessage {
  return {
    id,
    role: "user",
    content,
    action: { id: proposal.id, decision },
    locale,
    timestamp: new Date(at),
    status: "sent",
    failure: null,
  };
}

/** A conversa do servidor com os cliques, e os cartões deles, de volta no lugar. */
export function withClicks(messages: ChatMessage[], clicks: Click[]): ChatMessage[] {
  const restored: ChatMessage[] = [];
  for (const message of messages) {
    const click = clicks.find(({ answerId }) => answerId === message.id);
    if (click) {
      const asked = restored.findLastIndex(({ role }) => role === "assistant");
      const question = restored[asked];
      if (question?.role === "assistant") {
        restored[asked] = { ...question, proposedAction: click.proposal };
      }
      // Um servidor que passe a guardar o clique já manda a fala, e ela não pode aparecer duas vezes.
      if (restored.at(-1)?.role !== "user") restored.push(bubbleOf(click));
    }
    restored.push(message);
  }
  return restored;
}
