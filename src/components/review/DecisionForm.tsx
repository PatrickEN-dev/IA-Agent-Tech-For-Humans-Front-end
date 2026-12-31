"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button, buttonVariants } from "@/components/ui/Button";
import type { DecideResult } from "@/hooks/useReviewCases";
import { Link } from "@/i18n/navigation";
import { useCountry, useMoney } from "@/lib/country/CountryProvider";
import { mustNotSend } from "@/lib/country/ssn";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReviewCase, ReviewCaseRequest } from "@/types/api";

export const MIN_REASON = 10;
const MAX_REASON = 500;

/**
 * O motivo ainda não enviado de cada pedido. Fora do componente porque trocar de idioma desmonta a
 * página, e abrir outro caso desmonta o formulário.
 */
const drafts = new Map<string, string>();

interface DecisionFormProps {
  item: ReviewCase;
  onDecide: (request: ReviewCaseRequest) => Promise<DecideResult>;
}

/** O pedido já tinha fechado: por outra aba, ou por uma tentativa cuja resposta se perdeu. */
function AlreadyDecided() {
  const t = useTranslations("review");
  const ref = useRef<HTMLParagraphElement>(null);
  // O botão usado acabou de sumir, e o foco com ele.
  useEffect(() => ref.current?.focus(), []);
  return (
    <div>
      <p ref={ref} tabIndex={-1} className="mt-2">
        {t("decision.already_decided")}
      </p>
      <Link href="/" className={cn(buttonVariants(), "mt-4 w-full")}>
        {t("back")}
      </Link>
    </div>
  );
}

/** Aprovar ou recusar, sempre com um motivo escrito, que é o que o cliente vai ler. */
export function DecisionForm({ item, onDecide }: DecisionFormProps) {
  const t = useTranslations("review.decision");
  const tErrors = useTranslations("errors");
  const country = useCountry();
  const money = useMoney(item.country);
  const failureText = useFailureText();
  const id = useId();
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState(() => drafts.get(item.protocol) ?? "");
  const [tooShort, setTooShort] = useState(false);
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<Extract<DecideResult, { ok: false }> | null>(null);
  /** O que o servidor disse sobre a alçada. Continua valendo se a tentativa seguinte falhar. */
  const [overruled, setOverruled] = useState<string | null>(null);

  const { authority, requested } = item;
  const isKnownAbove = authority !== undefined && requested !== null && requested > authority;
  const authorityNotice =
    overruled ??
    (isKnownAbove ? t("above_authority_max", { maximum: money(authority) }) : null);

  // O texto fica: ninguém deve perder um parágrafo por causa de um número. O que espera é o envio.
  const hasSsn = mustNotSend(reason, item.country ?? country);
  const problem = hasSsn
    ? tErrors("ssn_in_text")
    : tooShort
      ? t("reason_short", { min: MIN_REASON })
      : null;

  const decide = async (decision: ReviewCaseRequest["decision"]) => {
    if (sending || hasSsn || (decision === "approve" && authorityNotice)) return;
    const text = reason.trim();
    if (text.length < MIN_REASON) {
      setTooShort(true);
      reasonRef.current?.focus();
      return;
    }
    setRefusal(null);
    setSending(true);
    const result = await onDecide({ decision, reason: text });
    setSending(false);
    if (result.ok || result.code === "already_decided") drafts.delete(item.protocol);
    if (result.ok) return;
    setRefusal(result);
    if (result.code === "above_authority") {
      setOverruled(result.failure.detail ?? t("above_authority"));
    }
  };

  const title = <h2 className="text-xl font-semibold">{t("title")}</h2>;

  if (refusal?.code === "already_decided") {
    return (
      <div>
        {title}
        <AlreadyDecided />
      </div>
    );
  }

  return (
    <div>
      {title}
      <label htmlFor={id} className="mt-3 block font-semibold">
        {t("reason")}
      </label>
      <p id={`${id}-hint`} className="text-sm text-ink-2">
        {t("reason_hint", { min: MIN_REASON })}
      </p>
      <textarea
        ref={reasonRef}
        id={id}
        rows={4}
        required
        maxLength={MAX_REASON}
        value={reason}
        onChange={(event) => {
          setReason(event.target.value);
          drafts.set(item.protocol, event.target.value);
          if (event.target.value.trim().length >= MIN_REASON) setTooShort(false);
        }}
        aria-invalid={problem !== null}
        aria-describedby={cn(problem && `${id}-error`, `${id}-hint`)}
        className="field mt-2 min-h-32 resize-y"
      />
      {problem && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-2 flex items-start gap-2 font-semibold text-fail"
        >
          <AlertCircle size={18} className="mt-[3px] shrink-0" aria-hidden="true" />
          {problem}
        </p>
      )}

      {authorityNotice && (
        <p
          id={`${id}-authority`}
          role={overruled ? "alert" : undefined}
          className="mt-3 font-semibold"
        >
          {keepMoneyTogether(authorityNotice)} {t("can_still_reject")}
        </p>
      )}
      {refusal?.code === null && (
        <p role="alert" className="mt-3 font-semibold text-fail">
          {failureText(refusal.failure)}
        </p>
      )}

      {/* aria-disabled, e não disabled: o navegador tira o foco de um botão desabilitado, e quem usa
          o teclado voltaria ao começo da página a cada tentativa. A medida em `rem` põe um embaixo do
          outro quando a letra cresce. */}
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2">
        <Button
          aria-disabled={sending || hasSsn || authorityNotice !== null}
          aria-describedby={authorityNotice ? `${id}-authority` : undefined}
          onClick={() => void decide("approve")}
          className="px-3"
        >
          {t("approve")}
        </Button>
        <Button
          variant="secondary"
          aria-disabled={sending || hasSsn}
          onClick={() => void decide("reject")}
          className="px-3"
        >
          {t("reject")}
        </Button>
      </div>
      <p role="status" className={cn("text-sm", sending && "mt-2")}>
        {sending && t("sending")}
      </p>
    </div>
  );
}
