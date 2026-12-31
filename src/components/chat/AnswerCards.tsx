"use client";

import { CreditCards, type CreditCardsContext } from "@/components/credit/CreditCards";
import { AnalystHandoff } from "@/components/review/AnalystHandoff";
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
  /** Id da resposta com o pedido que ainda espera uma pessoa. */
  openCase?: string | null;
}

/**
 * O que aparece abaixo do texto de uma resposta, na ordem da tela.
 *
 * É o único lugar que liga um dado da mensagem (proposta, decisão, bastidores) ao card que o
 * desenha. Um card novo entra aqui, sem mexer na lista de mensagens.
 */
export function AnswerCards({
  message,
  isLatest,
  disabled,
  onChip,
  credit,
  openCase,
}: AnswerCardsProps) {
  const { insight } = message;
  const service = SERVICES.find((known) => known === insight?.action);
  // Quem teve o cartão roubado lê o que fazer no próprio texto da resposta, que termina dizendo que este
  // banco é fictício. Um segundo aviso repetia a frase, e sumia na recarga, que só traz o texto.
  const isTip = insight !== null && insight.code !== "urgent_security";

  // Quem tomou uma decisão está escrito no pé dela, e não solto abaixo da folha.
  const foot = <TracePanel trace={message.trace} inReceipt />;

  return (
    <>
      {isTip && (
        <InsightNote
          insight={insight}
          locale={message.locale}
          service={isLatest ? service : undefined}
          disabled={disabled}
          onChip={onChip}
        />
      )}
      <CreditCards message={message} disabled={disabled} context={credit} foot={foot} />
      {message.id === openCase && <AnalystHandoff />}
      {!message.decision && <TracePanel trace={message.trace} />}
    </>
  );
}
