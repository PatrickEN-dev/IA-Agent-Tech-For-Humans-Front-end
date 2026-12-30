"use client";

import { useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import type { DecideResult } from "@/hooks/useReviewCases";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReviewCase, ReviewCaseRequest } from "@/types/api";

export const MIN_REASON = 10;
const MAX_REASON = 500;

interface DecisionFormProps {
  item: ReviewCase;
  onDecide: (request: ReviewCaseRequest) => Promise<DecideResult>;
}

/** Aprovar ou recusar, sempre com um motivo escrito, que é o que o cliente vai ler. */
export function DecisionForm({ item, onDecide }: DecisionFormProps) {
  const t = useTranslations("review.decision");
  const locale = useLocale();
  const failureText = useFailureText();
  const id = useId();
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState("");
  const [tooShort, setTooShort] = useState(false);
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<Extract<DecideResult, { ok: false }> | null>(null);

  const { authority, requested } = item;
  const knownAbove = authority !== undefined && requested !== null && requested > authority;
  const aboveAuthority = knownAbove || refusal?.code === "above_authority";
  const alreadyDecided = refusal?.code === "already_decided";

  const decide = async (decision: ReviewCaseRequest["decision"]) => {
    const text = reason.trim();
    if (text.length < MIN_REASON) {
      setTooShort(true);
      reasonRef.current?.focus();
      return;
    }
    setSending(true);
    const result = await onDecide({ decision, reason: text });
    setSending(false);
    setRefusal(result.ok ? null : result);
  };

  if (alreadyDecided) {
    return (
      <p role="alert" className="rounded border border-line bg-surface-muted p-3 text-sm text-ink">
        {t("already_decided")}
      </p>
    );
  }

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

      {aboveAuthority && (
        <p
          id={`${id}-authority`}
          role={refusal ? "alert" : undefined}
          className="mt-3 rounded border border-accent/60 bg-accent/5 px-3 py-2 text-sm text-ink"
        >
          {authority === undefined
            ? (refusal?.failure.detail ?? t("above_authority"))
            : t("above_authority_max", { maximum: formatMoney(authority, locale) })}{" "}
          {t("can_still_reject")}
        </p>
      )}
      {refusal && refusal.code === null && (
        <p
          role="alert"
          className="mt-3 rounded border border-danger/40 bg-danger-tint px-3 py-2 text-sm text-danger"
        >
          {failureText(refusal.failure)}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          disabled={sending || aboveAuthority}
          aria-describedby={aboveAuthority ? `${id}-authority` : undefined}
          onClick={() => void decide("approve")}
          className="h-11"
        >
          {t("approve")}
        </Button>
        <Button
          variant="secondary"
          disabled={sending}
          onClick={() => void decide("reject")}
          className="h-11"
        >
          {t("reject")}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {sending && t("sending")}
      </p>
    </div>
  );
}
