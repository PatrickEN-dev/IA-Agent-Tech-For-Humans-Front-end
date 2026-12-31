"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Disclosure } from "@/components/ui/Fold";
import { useMoney } from "@/lib/country/CountryProvider";
import type { Simulation } from "@/types/api";
import { CounterfactualList } from "./CounterfactualList";
import { FactorList } from "./FactorList";
import { OutcomeLabel } from "./OutcomeLabel";

/** O essencial em até três linhas, para ficar à vista enquanto se mexe nos controles. */
export function SimulationSummary({
  simulation,
  loading,
}: {
  simulation: Simulation;
  loading: boolean;
}) {
  const t = useTranslations("credit.simulator");
  const money = useMoney(simulation.country);
  const { outcome, score_now, score_after, ceiling_now, ceiling_after } = simulation;
  const change = (from: string, to: string) => (from === to ? to : t("change", { from, to }));
  // Sem uma entrevista na conta os dois são os de hoje, e a legenda da barra já os mostra.
  const showsScore = outcome === null || score_now !== score_after;

  return (
    <div className="relative">
      {/* O texto não esmaece: com o servidor acordando, o último resultado é lido por um minuto. */}
      {loading && (
        <Loader2
          size={18}
          className="absolute right-0 top-0.5 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}
      {outcome && (
        <OutcomeLabel outcome={outcome} className="pr-7">
          {t(`outcome.${outcome}`)}
        </OutcomeLabel>
      )}
      {showsScore && (
        <dl className="mt-1 text-md">
          <div className="flex flex-wrap gap-x-1">
            <dt className="text-ink-2">{t("score")}</dt>
            <dd className="font-semibold tabular-nums">{change(`${score_now}`, `${score_after}`)}</dd>
          </div>
          <div className="flex flex-wrap gap-x-1">
            <dt className="text-ink-2">{t("ceiling")}</dt>
            <dd className="font-semibold tabular-nums">
              {change(money(ceiling_now), money(ceiling_after))}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}

/** O que mudaria a resposta e até onde uma entrevista chega. */
export function SimulationDetails({ simulation }: { simulation: Simulation }) {
  const t = useTranslations("credit.simulator");
  const tDecision = useTranslations("credit.decision");
  const money = useMoney(simulation.country);
  const { best_case, ceiling_now, counterfactuals, factors } = simulation;

  return (
    <div className="mt-3 space-y-3">
      {counterfactuals.length > 0 && <CounterfactualList items={counterfactuals} />}
      <p>
        {best_case.ceiling > ceiling_now
          ? t("best_helps", { score: best_case.score, ceiling: money(best_case.ceiling) })
          : t("best_does_not_help", { ceiling: money(ceiling_now) })}
      </p>
      {factors.length > 0 && (
        <Disclosure summary={tDecision("factors")}>
          <FactorList factors={factors} />
        </Disclosure>
      )}
    </div>
  );
}
