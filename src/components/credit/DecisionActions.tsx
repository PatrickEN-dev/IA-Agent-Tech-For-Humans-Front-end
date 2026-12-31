"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { describeFailure } from "@/lib/conversation/failure";
import { useCountry } from "@/lib/country/CountryProvider";
import { mustNotSend } from "@/lib/country/ssn";
import { HttpError } from "@/lib/http";
import { creditApi } from "@/services/credit.service";
import type { Decision, Locale } from "@/types/api";
import { WhatIfSheet } from "./WhatIfSheet";

const MAX_REASON = 500;

/** O que liga a decisão ao cliente que pode agir sobre ela. */
export interface CustomerActions {
  sessionId: string;
  /** O limite de agora, que pode não ser mais o desta decisão. */
  limitToday: number;
  /** Já há um pedido com o analista. O servidor só aceita um por vez. */
  hasOpenCase?: boolean;
  /** A decisão mudou por aqui, e não por uma resposta do assistente. Traz o idioma das frases. */
  onChange: (decision: Decision, locale: Locale) => void;
}

interface ReviewFormProps extends Pick<CustomerActions, "sessionId" | "onChange"> {
  id: string;
  protocol: string;
}

function ReviewForm({ id, protocol, sessionId, onChange }: ReviewFormProps) {
  const t = useTranslations("credit.review");
  const tErrors = useTranslations("errors");
  const locale = useLocale();
  const country = useCountry();
  const failureText = useFailureText();
  const fieldId = useId();
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** O problema está no que foi escrito, e não no envio. */
  const [invalid, setInvalid] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);

  // O aviso entra acima do botão, e em um celular baixo ficava metade atrás do campo da conversa.
  // As chaves importam: o Chrome devolve uma promessa daqui, e o React a chamaria como limpeza.
  useEffect(() => {
    errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    // O número não sai do navegador, e o resto do texto fica no campo para a pessoa tirar só ele.
    const refused = mustNotSend(reason, country);
    setInvalid(refused);
    setError(refused ? tErrors("ssn_in_text") : null);
    if (refused) return;
    setSending(true);
    try {
      onChange(await creditApi.requestReview(sessionId, protocol, reason.trim(), { locale }), locale);
    } catch (cause) {
      const missing = cause instanceof HttpError && cause.status === 404;
      setError(missing ? t("unavailable") : failureText(describeFailure(cause)));
      setSending(false);
    }
  };

  return (
    <form id={id} onSubmit={(event) => void submit(event)} className="mt-4 max-w-[36em] space-y-3 [&:not(:last-child)]:mb-4">
      <label htmlFor={fieldId} className="block font-bold">
        {t("reason")}
      </label>
      <textarea
        id={fieldId}
        rows={3}
        maxLength={MAX_REASON}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${fieldId}-error` : undefined}
        className="field resize-y"
      />
      {error && (
        <p
          ref={errorRef}
          id={`${fieldId}-error`}
          role="alert"
          className="flex scroll-m-3 items-start gap-2 font-semibold text-fail"
        >
          <AlertCircle size={20} className="mt-[3px] shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      <Button type="submit" aria-disabled={sending}>
        {t(sending ? "sending" : "send")}
      </Button>
    </form>
  );
}

/** O que o cliente pode fazer com a decisão: testar outros valores ou pedir que alguém a reveja. */
export function DecisionActions({
  decision,
  sessionId,
  limitToday,
  hasOpenCase,
  onChange,
  children,
}: CustomerActions & {
  decision: Decision;
  /** O que vai na mesma linha, depois dos botões. */
  children: ReactNode;
}) {
  const t = useTranslations("credit.review");
  const tSimulator = useTranslations("credit.simulator");
  const formId = useId();
  const [simulating, setSimulating] = useState(false);
  const [asking, setAsking] = useState(false);
  const [sent, setSent] = useState(false);
  const sentRef = useRef<HTMLParagraphElement>(null);

  const canSimulate = decision.kind !== "limit_decrease";
  // Oferecer outra análise com uma em aberto deixava o cliente escrever o motivo inteiro para depois
  // ouvir que não pode.
  const canAsk = decision.can_request_review && !hasOpenCase;
  // Depois que alguém decide, "agora quem decide é uma pessoa" já não é verdade.
  const waiting = sent && decision.outcome === "pending_review";

  // O formulário sai da tela com o foco dentro dele. O aviso de envio é o lugar natural para ele.
  useEffect(() => {
    if (!waiting) return;
    sentRef.current?.focus({ preventScroll: true });
    // O formulário que saiu era alto. O Chrome segura a posição de quem lê quando isso acontece, e o
    // Safari não: no iPhone o aviso ficava cortado na borda.
    sentRef.current?.scrollIntoView({ block: "nearest" });
  }, [waiting]);

  return (
    <>
      {waiting && (
        <p ref={sentRef} tabIndex={-1} className="mb-3 scroll-m-3 font-semibold">
          {t("sent")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2.5">
        {canAsk && (
          <Button
            variant="secondary"
            className="grow sm:grow-0"
            aria-expanded={asking}
            aria-controls={asking ? formId : undefined}
            onClick={() => setAsking(!asking)}
          >
            {t("open")}
          </Button>
        )}
        {canSimulate && (
          <Button
            variant="secondary"
            className="grow sm:grow-0"
            onClick={() => setSimulating(true)}
          >
            {tSimulator("open")}
          </Button>
        )}
        {children}
      </div>
      {canAsk && asking && (
        <ReviewForm
          id={formId}
          protocol={decision.protocol}
          sessionId={sessionId}
          onChange={(updated, locale) => {
            onChange(updated, locale);
            setAsking(false);
            setSent(true);
          }}
        />
      )}
      {simulating && (
        <WhatIfSheet
          decision={decision}
          sessionId={sessionId}
          limitToday={limitToday}
          onClose={() => setSimulating(false)}
        />
      )}
    </>
  );
}
