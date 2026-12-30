"use client";

import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { DecisionCard } from "@/components/credit/DecisionCard";
import type { DecideResult } from "@/hooks/useReviewCases";
import { formatMoney, keepMoneyTogether } from "@/lib/format";
import type { ReviewCase, ReviewCaseRequest } from "@/types/api";
import { CaseResult } from "./CaseResult";
import { statusOf } from "./caseStatus";
import { DecisionForm } from "./DecisionForm";

function Dossier({ dossier }: Pick<ReviewCase, "dossier">) {
  const t = useTranslations("review.case");
  if (dossier.length === 0) return null;
  return (
    <section className="rounded border border-line bg-surface px-4 py-3">
      <h3 className="text-sm font-semibold text-ink">{t("dossier")}</h3>
      <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{t("dossier_note")}</p>
      <dl className="mt-2 divide-y divide-line border-t border-line text-sm">
        {dossier.map((row, index) => (
          <div key={index} className="flex items-baseline justify-between gap-4 py-2">
            <dt className="shrink-0 text-ink-muted">{row.label}</dt>
            <dd className="min-w-0 text-right font-medium tabular-nums text-ink [overflow-wrap:anywhere]">
              {keepMoneyTogether(row.value)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface CaseViewProps {
  item: ReviewCase;
  onDecide: (request: ReviewCaseRequest) => Promise<DecideResult>;
}

/** Um pedido por inteiro: o que a política respondeu, o dossiê e a decisão de quem analisa. */
export function CaseView({ item, onDecide }: CaseViewProps) {
  const t = useTranslations("review.case");
  const locale = useLocale();
  const titleId = useId();
  const limit = formatMoney(item.limit_before, locale);

  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <h2 id={titleId} className="text-lg font-semibold leading-snug text-ink">
        {item.customer_name}
      </h2>
      <p className="mt-0.5 text-sm text-ink-muted">
        {item.requested === null
          ? t("asks_unknown", { limit })
          : t("asks", { requested: formatMoney(item.requested, locale), limit })}
      </p>
      <div className="mt-3 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <DecisionCard decision={item} readOnly />
          <Dossier dossier={item.dossier} />
        </div>
        <div className="rounded border border-line-strong bg-surface p-4 lg:sticky lg:top-4">
          {statusOf(item) === "open" ? (
            <DecisionForm item={item} onDecide={onDecide} />
          ) : (
            <CaseResult item={item} />
          )}
        </div>
      </div>
    </section>
  );
}
