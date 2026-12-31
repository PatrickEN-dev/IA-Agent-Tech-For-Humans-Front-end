"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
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

const MAX_REASON = 500;

interface ReviewFormProps {
  protocol: string;
  sessionId: string;
  /** A mesma decisão, agora em análise, com o idioma das frases. */
  onSent: (decision: Decision, locale: Locale) => void;
}

/** Pede que uma pessoa reveja uma recusa automática, com um campo para o cliente se explicar. */
export function ReviewForm({ protocol, sessionId, onSent }: ReviewFormProps) {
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

  // O aviso entra acima do botão, e em um celular baixo ficava fora da parte da folha que se vê.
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
      onSent(await creditApi.requestReview(sessionId, protocol, reason.trim(), { locale }), locale);
    } catch (cause) {
      const missing = cause instanceof HttpError && cause.status === 404;
      setError(missing ? t("unavailable") : failureText(describeFailure(cause)));
      setSending(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <div>
        <label htmlFor={fieldId} className="block text-md text-ink-2">
          {t("reason")}
        </label>
        <textarea
          id={fieldId}
          rows={2}
          maxLength={MAX_REASON}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${fieldId}-error` : undefined}
          className="field mt-1.5 resize-y"
        />
      </div>
      {error && (
        <p
          ref={errorRef}
          id={`${fieldId}-error`}
          role="alert"
          className="flex scroll-m-3 items-start gap-2 font-semibold text-fail"
        >
          <AlertCircle size={20} className="mt-px shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" aria-disabled={sending}>
        {t(sending ? "sending" : "send")}
      </Button>
    </form>
  );
}
