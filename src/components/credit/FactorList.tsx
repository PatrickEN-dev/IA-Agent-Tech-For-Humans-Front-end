"use client";

import { useLocale, useTranslations } from "next-intl";
import type { DecisionFactor, Locale } from "@/types/api";

/** As parcelas do score. Uma parcela negativa não tem barra: o que ela tira está no número. */
export function FactorList({ factors, lang }: { factors: DecisionFactor[]; lang?: Locale }) {
  const t = useTranslations("credit.decision");
  const locale = useLocale();
  const points = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });

  return (
    <ul role="list" className="space-y-2.5">
      {factors.map((factor) => {
        const share = factor.max_points > 0 ? factor.points / factor.max_points : 0;
        const filled = `${100 * Math.min(1, Math.max(0, share))}%`;
        return (
          <li key={factor.code}>
            <div className="flex items-baseline justify-between gap-3">
              <span lang={lang} className="min-w-0">
                {factor.label}
              </span>
              <span className="shrink-0 tabular-nums text-ink-2">
                {t("factor_points", {
                  points: points(factor.points),
                  max: points(factor.max_points),
                })}
              </span>
            </div>
            <svg width="100%" height="6" className="mt-1 block" aria-hidden="true">
              <rect width="100%" height="6" rx="3" className="fill-track forced-colors:fill-[GrayText]" />
              <rect width={filled} height="6" rx="3" className="fill-current" />
            </svg>
          </li>
        );
      })}
    </ul>
  );
}
