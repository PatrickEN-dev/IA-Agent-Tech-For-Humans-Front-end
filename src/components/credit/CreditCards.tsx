"use client";

import { useEffect, type ReactNode } from "react";
import { useLocale } from "next-intl";
import type { Proposal } from "@/lib/credit/proposals";
import { creditApi } from "@/services/credit.service";
import type { ActionDecision, Decision, Locale } from "@/types/api";
import type { AssistantMessage } from "@/types/chat";
import { ConfirmCard } from "./ConfirmCard";
import { DecisionBubble } from "./DecisionBubble";
import type { CustomerActions } from "./DecisionSheet";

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
  /** O pedido desta resposta ainda espera uma pessoa. */
  openCase: boolean;
  /** O primeiro balão daqui abre a sequência do banco. */
  first: boolean;
  /** A resposta acabou de chegar. Em uma conversa retomada tudo aparece parado. */
  animate: boolean;
  /** Vai na folha da decisão, em "Como foi decidido". */
  foot?: ReactNode;
}

/**
 * Busca a decisão do cliente de novo quando ela está em outro idioma.
 *
 * As frases vêm prontas, no idioma da resposta. Trocar o idioma da tela deixaria o balão metade em cada um; se a
 * busca falhar é assim que ele fica, com as frases marcadas no idioma delas.
 */
function useTranslation(decision: Decision | null, lang: Locale, customer?: CustomerActions | null) {
  const locale = useLocale();
  const protocol = decision?.protocol;
  const { sessionId, onChange } = customer ?? {};

  useEffect(() => {
    if (lang === locale || !protocol || !sessionId || !onChange) return;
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
}

/**
 * Os balões de crédito de uma resposta: a decisão que ela trouxe e, por último, a proposta que espera o cliente.
 * São irmãos dos outros balões da conversa, sem nada em volta.
 */
export function CreditCards({
  message,
  disabled,
  context,
  openCase,
  first,
  animate,
  foot,
}: CreditCardsProps) {
  const { decision, timestamp } = message;
  const lang = message.decisionLocale ?? message.locale;
  const { proposal, customer = null } = context ?? {};
  useTranslation(decision, lang, customer);

  return (
    <>
      {decision && (
        <DecisionBubble
          decision={decision}
          lang={lang}
          customer={customer}
          openCase={openCase}
          foot={foot}
          time={timestamp}
          first={first}
          animate={animate}
        />
      )}
      {context && proposal && (
        <ConfirmCard
          key={proposal.action.id}
          proposal={proposal}
          disabled={disabled}
          onResolve={context.onResolve}
          time={timestamp}
          first={first && !decision}
          animate={animate}
        />
      )}
    </>
  );
}
