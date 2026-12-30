"use client";

import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { DecisionCard } from "@/components/credit/DecisionCard";
import type { DecideResult } from "@/hooks/useReviewCases";
import { formatMoney, keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReviewCase, ReviewCaseRequest } from "@/types/api";
import { CaseResult } from "./CaseResult";
import { statusOf } from "./caseStatus";
import { DecisionForm } from "./DecisionForm";

/** A partir daqui um valor do dossiê é um texto para ler, e não um dado para destacar. */
const PARAGRAPH_LENGTH = 80;

function Dossier({ dossier }: Pick<ReviewCase, "dossier">) {
  const t = useTranslations("review.case");
  if (dossier.length === 0) return null;
  return (
    <section className="rounded border border-line bg-surface px-4 py-3">
      <h3 className="text-sm font-semibold text-ink">{t("dossier")}</h3>
      <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{t("dossier_note")}</p>
      <dl className="mt-2 divide-y divide-line border-t border-line text-sm">
        {dossier.map((row, index) => (
          // Um valor que não cabe ao lado, como o que o cliente escreveu, desce e vira parágrafo.
          <div
            key={index}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2"
          >
            <dt className="text-ink-muted">{row.label}</dt>
            <dd
              className={cn(
                "tabular-nums text-ink [overflow-wrap:anywhere]",
                row.value.length > PARAGRAPH_LENGTH ? "leading-relaxed" : "font-medium"
              )}
            >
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
  const t = useTranslations("review");
  const locale = useLocale();
  const titleId = useId();
  const isOpen = statusOf(item) === "open";
  const limit = formatMoney(item.limit_before, locale);

  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <h2
        id={titleId}
        className="text-lg font-semibold leading-snug text-ink [overflow-wrap:anywhere]"
      >
        {item.customer_name || t("unnamed")}
      </h2>
      {/* Depois da decisão, "hoje tem" falaria do limite antigo. */}
      {isOpen && (
        <p className="mt-0.5 text-sm text-ink-muted">
          {item.requested === null
            ? t("case.asks_unknown", { limit })
            : t("case.asks", { requested: formatMoney(item.requested, locale), limit })}
        </p>
      )}
      <div className="mt-3 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <div>
            {/* O cartão fala com o cliente ("your score"), e quem lê aqui é quem analisa. */}
            <p className="mb-1.5 text-xs leading-relaxed text-ink-muted">{t("case.card_note")}</p>
            <DecisionCard decision={item} readOnly />
          </div>
          <Dossier dossier={item.dossier} />
        </div>
        <div className="rounded border border-line-strong bg-surface p-4 lg:sticky lg:top-4">
          {isOpen ? (
            <DecisionForm item={item} onDecide={onDecide} />
          ) : (
            <CaseResult item={item} />
          )}
        </div>
      </div>
    </section>
  );
}
