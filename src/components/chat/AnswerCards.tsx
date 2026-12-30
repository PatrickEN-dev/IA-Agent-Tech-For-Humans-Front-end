"use client";

import { CreditCards, type CreditCardsContext } from "@/components/credit/CreditCards";
import { TracePanel } from "@/components/trace/TracePanel";
import type { AssistantMessage } from "@/types/chat";
import { SERVICES, type ChipKey } from "./chips";
import { InsightNote } from "./InsightNote";

export interface AnswerCardsProps {
  message: AssistantMessage;
  /** Só a última resposta aceita ação: um botão antigo falaria de um momento que já passou. */
  isLatest: boolean;
  disabled: boolean;
  onChip: (chip: ChipKey) => void;
  /** O que liga os cards de crédito à conversa. Sem isto, a decisão aparece só para leitura. */
  credit?: CreditCardsContext;
}

/**
 * O que aparece abaixo do texto de uma resposta, na ordem da tela.
 *
 * É o único lugar que liga um dado da mensagem (proposta, decisão, bastidores) ao card que o
 * desenha. Um card novo entra aqui, sem mexer na lista de mensagens.
 */
export function AnswerCards({ message, isLatest, disabled, onChip, credit }: AnswerCardsProps) {
  const { insight } = message;
  const service = SERVICES.find((known) => known === insight?.action);

  return (
    <>
      {insight && (
        <InsightNote
          insight={insight}
          locale={message.locale}
          service={isLatest ? service : undefined}
          disabled={disabled}
          onChip={onChip}
        />
      )}
      <CreditCards message={message} disabled={disabled} context={credit} />
      <TracePanel trace={message.trace} />
    </>
  );
}
