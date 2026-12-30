"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button, buttonVariants } from "@/components/ui/Button";
import type { DecideResult } from "@/hooks/useReviewCases";
import { Link } from "@/i18n/navigation";
import { formatMoney, keepMoneyTogether } from "@/lib/format";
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
      <p ref={ref} tabIndex={-1} className="text-sm leading-relaxed text-ink focus:outline-none">
        {t("decision.already_decided")}
      </p>
      <Link href="/" className={cn(buttonVariants(), "mt-4 h-11 w-full")}>
        {t("back")}
      </Link>
    </div>
  );
}

/** Aprovar ou recusar, sempre com um motivo escrito, que é o que o cliente vai ler. */
export function DecisionForm({ item, onDecide }: DecisionFormProps) {
  const t = useTranslations("review.decision");
  const locale = useLocale();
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
    (isKnownAbove ? t("above_authority_max", { maximum: formatMoney(authority, locale) }) : null);

  const decide = async (decision: ReviewCaseRequest["decision"]) => {
    if (sending || (decision === "approve" && authorityNotice)) return;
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

  if (refusal?.code === "already_decided") return <AlreadyDecided />;

  return (
    <div>
      <h3 className="text-sm font-semibold text-ink">{t("title")}</h3>
      <label htmlFor={id} className="mt-3 block text-sm font-medium text-ink">
        {t("reason")}
      </label>
      <p id={`${id}-hint`} className="mt-0.5 text-xs leading-relaxed text-ink-muted">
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
        aria-invalid={tooShort}
        aria-describedby={`${id}-hint${tooShort ? ` ${id}-error` : ""}`}
        // 16 px no celular: abaixo disso o iPhone amplia a página ao focar o campo.
        className={cn(
          "mt-1.5 block w-full resize-y rounded border bg-surface px-3 py-2 text-base text-ink focus:outline-none focus:ring-1 md:text-sm",
          tooShort
            ? "border-danger focus:ring-danger"
            : "border-line-control focus:border-navy-ink focus:ring-navy-ink"
        )}
      />
      {tooShort && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-danger">
          {t("reason_short", { min: MIN_REASON })}
        </p>
      )}

      {authorityNotice && (
        <p
          id={`${id}-authority`}
          role={overruled ? "alert" : undefined}
          className="mt-3 rounded border border-accent/60 bg-accent/5 px-3 py-2 text-sm text-ink"
        >
          {keepMoneyTogether(authorityNotice)} {t("can_still_reject")}
        </p>
      )}
      {refusal?.code === null && (
        <p
          role="alert"
          className="mt-3 rounded border border-danger/40 bg-danger-tint px-3 py-2 text-sm text-danger"
        >
          {failureText(refusal.failure)}
        </p>
      )}

      {/* aria-disabled, e não disabled: o navegador tira o foco de um botão desabilitado, e quem usa
          o teclado voltaria ao começo da página a cada tentativa. */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          aria-disabled={sending || authorityNotice !== null}
          aria-describedby={authorityNotice ? `${id}-authority` : undefined}
          onClick={() => void decide("approve")}
          className="h-11"
        >
          {t("approve")}
        </Button>
        <Button
          variant="secondary"
          aria-disabled={sending}
          onClick={() => void decide("reject")}
          className="h-11"
        >
          {t("reject")}
        </Button>
      </div>
      <p role="status" className={cn("text-xs text-ink-muted", sending && "mt-2")}>
        {sending && t("sending")}
      </p>
    </div>
  );
}
