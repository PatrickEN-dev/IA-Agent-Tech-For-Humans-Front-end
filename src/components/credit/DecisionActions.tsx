"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AlertCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { describeFailure } from "@/lib/conversation/failure";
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
  /** A decisão mudou por aqui, e não por uma resposta do assistente. Traz o idioma das frases. */
  onChange: (decision: Decision, locale: Locale) => void;
}

interface ReviewFormProps extends Pick<CustomerActions, "sessionId" | "onChange"> {
  id: string;
  protocol: string;
}

function ReviewForm({ id, protocol, sessionId, onChange }: ReviewFormProps) {
  const t = useTranslations("credit.review");
  const locale = useLocale();
  const failureText = useFailureText();
  const fieldId = useId();
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      onChange(await creditApi.requestReview(sessionId, protocol, reason.trim(), { locale }), locale);
    } catch (cause) {
      const failure = describeFailure(cause);
      const missing = cause instanceof HttpError && cause.status === 404;
      // A frase geral do limite de chamadas fala de mensagens, e aqui não houve nenhuma.
      if (missing) setError(t("unavailable"));
      else setError(failure.reason === "rate_limited" ? t("rate_limited") : failureText(failure));
      setSending(false);
    }
  };

  return (
    <form id={id} onSubmit={(event) => void submit(event)} className="space-y-2">
      <label htmlFor={fieldId} className="block font-medium">
        {t("reason")}
      </label>
      <textarea
        id={fieldId}
        rows={3}
        maxLength={MAX_REASON}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        className="block w-full resize-y rounded border border-line-control bg-surface px-3 py-2 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
      />
      {error && (
        <p role="alert" className="flex items-start gap-2 text-danger">
          <AlertCircle size={16} className="mt-[3px] shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      <Button type="submit" className="h-11" aria-disabled={sending}>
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
  onChange,
}: CustomerActions & { decision: Decision }) {
  const t = useTranslations("credit.review");
  const tSimulator = useTranslations("credit.simulator");
  const formId = useId();
  const [simulating, setSimulating] = useState(false);
  const [asking, setAsking] = useState(false);
  const [sent, setSent] = useState(false);
  const sentRef = useRef<HTMLParagraphElement>(null);

  const canSimulate = decision.kind !== "limit_decrease";
  const canAsk = decision.can_request_review;
  // Depois que alguém decide, "agora quem decide é uma pessoa" já não é verdade.
  const waiting = sent && decision.outcome === "pending_review";

  // O formulário sai da tela com o foco dentro dele. O aviso de envio é o lugar natural para ele.
  useEffect(() => {
    if (waiting) sentRef.current?.focus({ preventScroll: true });
  }, [waiting]);

  if (!canSimulate && !canAsk && !waiting) return null;

  return (
    <div className="border-t border-line px-4 py-3">
      <div className="space-y-3">
        {waiting && (
          <p ref={sentRef} tabIndex={-1} className="rounded focus:outline-none">
            {t("sent")}
          </p>
        )}
        {(canSimulate || canAsk) && (
          <div className="flex flex-wrap gap-2">
            {canSimulate && (
              <Button
                variant="secondary"
                className="h-11 grow sm:grow-0"
                onClick={() => setSimulating(true)}
              >
                {tSimulator("open")}
              </Button>
            )}
            {canAsk && (
              <Button
                variant="secondary"
                className="h-11 grow sm:grow-0"
                aria-expanded={asking}
                aria-controls={asking ? formId : undefined}
                onClick={() => setAsking(!asking)}
              >
                {t("open")}
              </Button>
            )}
          </div>
        )}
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
      </div>
      {simulating && (
        <WhatIfSheet
          decision={decision}
          sessionId={sessionId}
          limitToday={limitToday}
          onClose={() => setSimulating(false)}
        />
      )}
    </div>
  );
}
