"use client";

import { useTranslations } from "next-intl";
import { useRemote } from "@/hooks/useRemote";
import { cn } from "@/lib/utils";
import { demoApi } from "@/services/demo.service";
import type { EvalReport, EvalSuite } from "@/types/evals";
import { Bar } from "./Bar";
import { ConversationResults } from "./ConversationResults";
import { byLanguage, percent, publishedMisses, withheldMisses, type Miss } from "./evalSummary";
import { RemoteNotice } from "./RemoteNotice";

function Suite({ suite }: { suite: EvalSuite }) {
  const t = useTranslations("how.evals");
  const { correct, total, strict_accuracy: strict } = suite;
  const trusted = suite.role === "holdout";

  return (
    <div>
      <p className="flex items-baseline gap-2">
        <span
          className={cn(
            "text-2xl font-semibold tabular-nums tracking-tight",
            !trusted && "text-ink-muted"
          )}
        >
          {t("percent", { value: percent(correct, total) })}
        </span>
        <span className="tabular-nums text-ink-muted">{t("sentences", { correct, total })}</span>
      </p>
      <div className="mt-1.5">
        <Bar share={correct / total} muted={!trusted} />
      </div>
      <p className="mt-1.5 text-xs text-ink-muted">
        {t("errors", { wrong: suite.wrong_label, abstained: suite.abstained_when_unsure })}
        {strict < suite.accuracy && ` ${t("strict", { value: percent(strict, 1) })}`}
      </p>
      <p className="mt-0.5 text-xs text-ink-muted [overflow-wrap:anywhere]">{suite.file}</p>
    </div>
  );
}

function Role({ role, suites }: { role: EvalSuite["role"]; suites: EvalSuite[] }) {
  const t = useTranslations("how.evals");
  const trusted = role === "holdout";
  if (suites.length === 0) return <p className="text-ink-muted">{t("no_suite")}</p>;

  return (
    <div className={cn("space-y-4 border-l-2 pl-4", trusted ? "border-navy-ink" : "border-line")}>
      <p className={cn("text-xs font-medium", trusted ? "text-navy-ink" : "text-ink-muted")}>
        {t(`${role}.label`)}
      </p>
      {suites.map((suite) => (
        <Suite key={suite.file} suite={suite} />
      ))}
    </div>
  );
}

function Misses({ misses }: { misses: Miss[] }) {
  const t = useTranslations("how.evals");
  return (
    <details>
      <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded font-medium text-navy-ink underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink">
        {t("show_misses", { count: misses.length })}
      </summary>
      <ul className="mt-1 divide-y divide-line border-y border-line">
        {misses.map(({ text, lang, expected, found }, index) => (
          <li key={index} className="py-2">
            {/* Sem o idioma, o leitor de tela lê a frase em português com a voz inglesa. */}
            <p lang={lang}>{t("quoted", { text })}</p>
            <p className="mt-0.5 text-xs text-ink-muted [overflow-wrap:anywhere]">
              {found === null ? t("miss_abstained", { expected }) : t("miss", { expected, found })}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Report({ report }: { report: EvalReport }) {
  const t = useTranslations("how.evals");
  const misses = publishedMisses(report);
  const withheld = withheldMisses(report.suites);
  const { slots, conversations } = report;

  return (
    <div className="space-y-6 text-sm leading-relaxed">
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {(["development", "holdout"] as const).map((role) => (
          <div key={role}>
            <h3 className="font-semibold">{t(`${role}.title`)}</h3>
            <p className="mt-1 text-ink-muted">{t(`${role}.text`)}</p>
          </div>
        ))}
      </div>

      <div className="divide-y divide-line border-y border-line">
        {byLanguage(report.suites).map(({ lang, development, holdout }) => (
          <section key={lang} className="py-5">
            <h3 className="font-semibold">{t(`language.${lang}`)}</h3>
            <div className="mt-3 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <Role role="development" suites={development} />
              <Role role="holdout" suites={holdout} />
            </div>
          </section>
        ))}
      </div>

      {slots && (
        <p className="max-w-[68ch]">
          {t("slots", { correct: slots.correct, total: slots.total, wrong: slots.wrong_values })}
        </p>
      )}

      <div className="max-w-[68ch] space-y-2">
        <h3 className="font-semibold">{t("misses_title")}</h3>
        {misses.length > 0 ? <Misses misses={misses} /> : <p>{t("no_misses")}</p>}
        {withheld > 0 && <p>{t("withheld", { count: withheld })}</p>}
      </div>

      {conversations && <ConversationResults report={conversations} />}
    </div>
  );
}

/** GET /api/demo/evals: o relatório que o CI gera, sem arredondar a favor. */
export function EvalResults() {
  const t = useTranslations("how.evals");
  const remote = useRemote(demoApi.getEvals);
  return remote.value ? (
    <Report report={remote.value} />
  ) : (
    <RemoteNotice remote={remote} missing={t("missing")} />
  );
}
