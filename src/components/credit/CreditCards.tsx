"use client";

import type { Proposal } from "@/lib/credit/proposals";
import type { ActionDecision, Decision } from "@/types/api";
import type { AssistantMessage } from "@/types/chat";
import { ChatCard } from "./ChatCard";
import { ConfirmCard } from "./ConfirmCard";
import { DecisionCard } from "./DecisionCard";

export interface CreditCardsContext {
  sessionId: string | null;
  proposal: Proposal | null;
  onResolve: (decision: ActionDecision) => void;
  /** A decisão mudou por aqui, e não por uma resposta do assistente. */
  onDecisionChange: (decision: Decision) => void;
}

interface CreditCardsProps {
  message: AssistantMessage;
  disabled: boolean;
  context?: CreditCardsContext;
}

/** Os cards de crédito de uma resposta: a proposta que ela fez e a decisão que ela trouxe. */
export function CreditCards({ message, disabled, context }: CreditCardsProps) {
  const { decision, locale } = message;
  const proposal = context?.proposal;

  return (
    <>
      {context && proposal && (
        <ChatCard>
          <ConfirmCard
            key={proposal.action.id}
            proposal={proposal}
            disabled={disabled}
            onResolve={context.onResolve}
          />
        </ChatCard>
      )}
      {decision && (
        <ChatCard>
          {/* Sem sessão (atendimento encerrado) não há a quem pedir nada: fica o comprovante. */}
          {context?.sessionId ? (
            <DecisionCard
              decision={decision}
              lang={locale}
              sessionId={context.sessionId}
              onChange={context.onDecisionChange}
            />
          ) : (
            <DecisionCard decision={decision} lang={locale} readOnly />
          )}
        </ChatCard>
      )}
    </>
  );
}
