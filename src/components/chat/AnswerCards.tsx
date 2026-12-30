"use client";

import { ChatCard } from "@/components/credit/ChatCard";
import { DecisionCard } from "@/components/credit/DecisionCard";
import { UrgentNotice } from "@/components/account/UrgentNotice";
import { AnalystHandoff } from "@/components/review/AnalystHandoff";
import type { AssistantMessage } from "@/types/chat";
import { SERVICES, type ChipKey } from "./chips";
import { InsightNote } from "./InsightNote";

export interface AnswerCardsProps {
  message: AssistantMessage;
  /** Só a última resposta aceita ação: um botão antigo falaria de um momento que já passou. */
  isLatest: boolean;
  disabled: boolean;
  onChip: (chip: ChipKey) => void;
  /** Id da resposta com o pedido que ainda espera uma pessoa. */
  openCase?: string | null;
}

/**
 * O que aparece abaixo do texto de uma resposta, na ordem da tela.
 *
 * É o único lugar que liga um dado da mensagem (proposta, decisão, bastidores) ao card que o
 * desenha. Um card novo entra aqui, sem mexer na lista de mensagens.
 */
export function AnswerCards({ message, isLatest, disabled, onChip, openCase }: AnswerCardsProps) {
  const { insight } = message;
  const service = SERVICES.find((known) => known === insight?.action);
  // Quem teve o cartão roubado precisa de um aviso só, e não de uma dica ao lado dele.
  const isUrgent = insight?.code === "urgent_security";

  return (
    <>
      {isUrgent && <UrgentNotice />}
      {insight && !isUrgent && (
        <InsightNote
          insight={insight}
          locale={message.locale}
          service={isLatest ? service : undefined}
          disabled={disabled}
          onChip={onChip}
        />
      )}
      {message.decision && (
        <ChatCard>
          <DecisionCard decision={message.decision} lang={message.locale} />
        </ChatCard>
      )}
      {message.id === openCase && (
        <ChatCard>
          <AnalystHandoff />
        </ChatCard>
      )}
    </>
  );
}
