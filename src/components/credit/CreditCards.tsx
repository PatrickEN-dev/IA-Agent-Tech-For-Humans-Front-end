"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import type { Proposal } from "@/lib/credit/proposals";
import { creditApi } from "@/services/credit.service";
import type { ActionDecision, Decision, Locale } from "@/types/api";
import type { AssistantMessage } from "@/types/chat";
import { ChatCard } from "./ChatCard";
import { ConfirmCard } from "./ConfirmCard";
import type { CustomerActions } from "./DecisionActions";
import { DecisionCard } from "./DecisionCard";

export interface CreditCardsContext {
  proposal: Proposal | null;
  onResolve: (decision: ActionDecision) => void;
  /** `null` quando ninguém está identificado: sem cliente o servidor recusa qualquer pedido. */
  customer: CustomerActions | null;
}

interface CreditCardsProps {
  message: AssistantMessage;
  disabled: boolean;
  context?: CreditCardsContext;
}

interface OwnDecisionProps extends CustomerActions {
  decision: Decision;
  lang: Locale;
}

/**
 * A decisão do próprio cliente, com as frases no idioma da tela.
 *
 * Elas vêm prontas, no idioma da resposta. Trocar o idioma da tela deixaria o card metade em cada
 * um; se a busca falhar é assim que ele fica, com as frases marcadas no idioma delas.
 */
function OwnDecision({ decision, lang, ...customer }: OwnDecisionProps) {
  const locale = useLocale();
  const { protocol } = decision;
  const { sessionId, onChange } = customer;

  useEffect(() => {
    if (lang === locale) return;
    const controller = new AbortController();
    const { signal } = controller;
    creditApi.getDecision(sessionId, protocol, { locale, signal }).then(
      (translated) => {
        if (!signal.aborted) onChange(translated, locale);
      },
      () => {}
    );
    return () => controller.abort();
  }, [lang, locale, sessionId, protocol, onChange]);

  return <DecisionCard decision={decision} lang={lang} {...customer} />;
}

/** Os cards de crédito de uma resposta: a proposta que ela fez e a decisão que ela trouxe. */
export function CreditCards({ message, disabled, context }: CreditCardsProps) {
  const { decision } = message;
  const lang = message.decisionLocale ?? message.locale;
  const { proposal, customer } = context ?? {};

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
          {customer ? (
            <OwnDecision decision={decision} lang={lang} {...customer} />
          ) : (
            <DecisionCard decision={decision} lang={lang} readOnly />
          )}
        </ChatCard>
      )}
    </>
  );
}
