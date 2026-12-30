"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { deciderKey } from "@/components/trace/describe";
import { useQuantity } from "@/components/trace/useQuantity";
import { Button } from "@/components/ui/Button";
import { useRemote } from "@/hooks/useRemote";
import { Link } from "@/i18n/navigation";
import { demoApi } from "@/services/demo.service";
import type { Metrics } from "@/types/api";
import { Bar } from "./Bar";
import { RemoteNotice } from "./RemoteNotice";
import { TEXT_LINK } from "./Section";

const DAY = 86_400;

/** "3 minutos", "2 horas", "5 dias": a maior unidade inteira. */
function uptimeText(seconds: number, locale: string): string {
  const [unit, size] =
    seconds < 3600 ? ["minute", 60] : seconds < 2 * DAY ? ["hour", 3600] : ["day", DAY];
  const amount = Math.max(1, Math.floor(seconds / (size as number)));
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: unit as string,
    unitDisplay: "long",
  }).format(amount);
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-medium tabular-nums [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Numbers({ metrics }: { metrics: Metrics }) {
  const t = useTranslations("how.live");
  const tDecider = useTranslations("trace.decided_by");
  const { duration, cost } = useQuantity();
  const { turns, guard, model, breaker, commit } = metrics;

  const deciders = Object.entries(metrics.decided_by).sort(([, a], [, b]) => b - a);

  return (
    <div className="grid gap-x-10 gap-y-6 text-sm md:grid-cols-2">
      <div>
        <h3 className="font-semibold">{t("who_decided")}</h3>
        <ul className="mt-3 space-y-3">
          {deciders.map(([decider, count]) => (
            <li key={decider}>
              <div className="mb-1 flex items-baseline justify-between gap-4">
                <span>{tDecider(deciderKey(decider))}</span>
                <span className="tabular-nums text-ink-muted">{t("share", { count, turns })}</span>
              </div>
              <Bar share={count / turns} />
            </li>
          ))}
        </ul>
      </div>
      <dl className="divide-y divide-line border-y border-line md:self-start">
        <Fact label={t("p50")}>{duration(metrics.p50_ms)}</Fact>
        <Fact label={t("p95")}>{duration(metrics.p95_ms)}</Fact>
        <Fact label={t("llm_calls")}>{metrics.llm_calls}</Fact>
        {metrics.llm_calls > 0 && <Fact label={t("cost")}>{cost(metrics.llm_cost_usd)}</Fact>}
        <Fact label={t("guard")}>
          {guard.passed + guard.rejected === 0 ? t("guard_idle") : t("guard_result", guard)}
        </Fact>
        <Fact label={t("model")}>
          {breaker === "disabled" || !model ? t("model_off") : model}
          {(breaker === "open" || breaker === "half_open") && (
            <span className="block text-xs font-normal text-ink-muted">{t("model_paused")}</span>
          )}
        </Fact>
        <Fact label={t("version")}>
          {commit ? `${metrics.version} · ${commit.slice(0, 7)}` : metrics.version}
        </Fact>
      </dl>
    </div>
  );
}

/** GET /api/demo/metrics. Todo número aparece com o tamanho da amostra de onde saiu. */
export function LiveNumbers() {
  const t = useTranslations("how.live");
  const locale = useLocale();
  const failureText = useFailureText();
  const remote = useRemote(demoApi.getMetrics);
  const { value: metrics, loading, failure, reload } = remote;

  if (!metrics) return <RemoteNotice remote={remote} missing={t("missing")} />;

  const uptime = uptimeText(metrics.uptime_s, locale);
  const { turns, window } = metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="max-w-[68ch]">
          {turns === 0
            ? t("empty", { uptime })
            : t(turns < window ? "sample" : "sample_full", { turns, uptime })}{" "}
          {turns === 0 && (
            <Link href="/" className={TEXT_LINK}>
              {t("talk_first")}
            </Link>
          )}
        </p>
        <Button
          variant="secondary"
          onClick={loading ? undefined : reload}
          aria-disabled={loading}
          className="min-h-11 shrink-0"
        >
          {t(loading ? "refreshing" : "refresh")}
        </Button>
      </div>
      {failure && (
        <p role="alert" className="text-sm text-danger">
          {`${failureText(failure)} ${t("stale")}`}
        </p>
      )}
      {turns > 0 && <Numbers metrics={metrics} />}
    </div>
  );
}
