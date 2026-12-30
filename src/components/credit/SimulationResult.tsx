"use client";

import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatMoney } from "@/lib/format";
import type { Simulation } from "@/types/api";
import { CounterfactualList } from "./CounterfactualList";
import { Disclosure } from "./Disclosure";
import { FactorList } from "./FactorList";
import { LimitBar } from "./LimitBar";
import { OutcomeLabel } from "./OutcomeLabel";

/** O essencial em três linhas. No celular fica preso ao pé da folha, à vista dos controles. */
export function SimulationSummary({
  simulation,
  loading,
}: {
  simulation: Simulation;
  loading: boolean;
}) {
  const t = useTranslations("credit.simulator");
  const locale = useLocale();
  const { outcome, score_now, score_after, ceiling_now, ceiling_after } = simulation;
  const change = (from: string, to: string) => (from === to ? to : t("change", { from, to }));

  return (
    <div className="relative">
      {/* O texto não esmaece: com o servidor acordando, o último resultado é lido por um minuto. */}
      {loading && (
        <Loader2
          size={16}
          className="absolute right-0 top-1 animate-spin text-ink-muted motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}
      {outcome && (
        <OutcomeLabel outcome={outcome} className="pr-6">
          {t(`outcome.${outcome}`)}
        </OutcomeLabel>
      )}
      <dl className="mt-1 space-y-0.5 text-ink">
        <div className="flex gap-2">
          <dt className="text-ink-muted">{t("score")}</dt>
          <dd className="font-medium tabular-nums">{change(`${score_now}`, `${score_after}`)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-ink-muted">{t("ceiling")}</dt>
          <dd className="font-medium tabular-nums">
            {change(formatMoney(ceiling_now, locale), formatMoney(ceiling_after, locale))}
          </dd>
        </div>
      </dl>
    </div>
  );
}

interface SimulationDetailsProps {
  simulation: Simulation;
  /** Limite de hoje. */
  limit: number;
  requested: number | null;
}

/** O pedido na régua, o que mudaria a resposta e até onde uma entrevista chega. */
export function SimulationDetails({ simulation, limit, requested }: SimulationDetailsProps) {
  const t = useTranslations("credit.simulator");
  const tDecision = useTranslations("credit.decision");
  const locale = useLocale();
  const { best_case, ceiling_now, ceiling_after, score_after, review_limit } = simulation;

  return (
    <div className="space-y-4">
      <LimitBar
        limit={limit}
        score={score_after}
        ceiling={ceiling_after}
        reviewLimit={review_limit ?? null}
        requested={requested}
      />
      {simulation.counterfactuals.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="font-semibold text-ink">{tDecision("what_would_change")}</h3>
          <CounterfactualList items={simulation.counterfactuals} />
        </section>
      )}
      <section className="space-y-1">
        <h3 className="font-semibold text-ink">{t("best_title")}</h3>
        <p>
          {best_case.ceiling > ceiling_now
            ? t("best_helps", {
                score: best_case.score,
                ceiling: formatMoney(best_case.ceiling, locale),
              })
            : t("best_does_not_help", { ceiling: formatMoney(ceiling_now, locale) })}
        </p>
      </section>
      {simulation.factors.length > 0 && (
        <div className="border-t border-line">
          <Disclosure summary={tDecision("factors")}>
            <FactorList factors={simulation.factors} />
          </Disclosure>
        </div>
      )}
    </div>
  );
}
