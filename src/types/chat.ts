import type { Failure } from "@/lib/conversation/failure";
import type { ActionDecision, Decision, Insight, Locale, ProposedAction, TurnTrace } from "./api";

interface BaseMessage {
  id: string;
  content: string;
  /** `null` quando o servidor não informou o horário (conversa retomada). */
  timestamp: Date | null;
  /** Idioma do texto, que não muda quando a interface troca de idioma. */
  locale: Locale;
  /** Veio do histórico do servidor, e não acabou de acontecer: aparece parada. */
  restored?: true;
}

export interface UserMessage extends BaseMessage {
  role: "user";
  status: "sending" | "sent" | "failed";
  failure: Failure | null;
  /** Preenchido quando a mensagem é o clique em um botão de confirmar ou recusar. */
  action: { id: string; decision: ActionDecision } | null;
}

/**
 * Resposta do assistente e o que veio com ela.
 *
 * Os campos além do texto são a matéria-prima dos cards exibidos abaixo da resposta (ver
 * AnswerCards): a mensagem guarda o dado, e não o card, para sobreviver à troca de idioma.
 */
export interface AssistantMessage extends BaseMessage {
  role: "assistant";
  proposedAction: ProposedAction | null;
  decision: Decision | null;
  /** Idioma das frases da decisão, quando já não é o da mensagem: ela pode ser buscada de novo. */
  decisionLocale?: Locale;
  insight: Insight | null;
  trace: TurnTrace | null;
}

export type ChatMessage = UserMessage | AssistantMessage;
