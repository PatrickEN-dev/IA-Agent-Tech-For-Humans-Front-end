"use client";

import { useTranslations } from "next-intl";
import { useRemote } from "@/hooks/useRemote";
import { cn } from "@/lib/utils";
import { demoApi } from "@/services/demo.service";
import type { EvalReport, EvalSuite } from "@/types/evals";
import { ConversationResults } from "./ConversationResults";
import {
  OUTCOMES,
  countsOf,
  developmentByLanguage,
  percent,
  publishedMisses,
  unreadByLanguage,
  withheldMisses,
  type Miss,
} from "./evalSummary";
import { RemoteNotice } from "./RemoteNotice";

const FILL = { right: "bg-navy-ink", abstained: "bg-line-control", wrong: "bg-danger" };

function Swatch({ outcome }: { outcome: keyof typeof FILL }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-sm", FILL[outcome])}
    />
  );
}

/** Um conjunto que ninguém leu: a barra inteira são todas as frases, e as três partes têm nome. */
function UnreadSuite({ suite }: { suite: EvalSuite }) {
  const t = useTranslations("how.evals");
  const counts = countsOf([suite]);
  const { unseen, wrong_ceiling: ceiling } = suite;

  return (
    <div>
      <p className="font-medium">{t(`unread.${suite.role as "validation" | "holdout"}`)}</p>
      <p className="text-xs tabular-nums text-ink-muted">{t("size", { total: counts.total })}</p>
      {/* Desenho: os mesmos números estão escritos logo abaixo. */}
      <div className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-sm" aria-hidden="true">
        {OUTCOMES.filter((outcome) => counts[outcome] > 0).map((outcome) => (
          <div key={outcome} className={FILL[outcome]} style={{ flex: `${counts[outcome]} 0 0` }} />
        ))}
      </div>
      <dl className="mt-1.5 divide-y divide-line">
        {OUTCOMES.map((outcome) => (
          <div key={outcome} className="flex items-baseline gap-2 py-1.5">
            <dt className="flex min-w-0 flex-1 items-center gap-2">
              <Swatch outcome={outcome} />
              {t(`outcome.${outcome}.label`)}
            </dt>
            <dd className="flex items-baseline gap-2 whitespace-nowrap tabular-nums">
              <span className="text-xs text-ink-muted">
                {t("share", { count: counts[outcome], total: counts.total })}
              </span>
              <span className="w-12 text-right font-semibold">
                {t("percent", { value: percent(counts[outcome], counts.total) })}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      {(unseen || ceiling < 100) && (
        <p className="mt-1 text-xs text-ink-muted">
          {unseen &&
            t("unread.unseen", {
              correct: unseen.correct,
              total: unseen.total,
              value: percent(unseen.correct, unseen.total),
            })}
          {unseen && ceiling < 100 && " "}
          {ceiling < 100 && t("unread.ceiling", { value: ceiling, total: counts.total })}
        </p>
      )}
    </div>
  );
}

function Unread({ suites }: { suites: EvalSuite[] }) {
  const t = useTranslations("how.evals");
  const languages = unreadByLanguage(suites);
  if (languages.length === 0) return null;

  return (
    <section>
      <h3 className="font-semibold">{t("unread.title")}</h3>
      <p className="mt-1 max-w-[68ch]">{t("unread.text")}</p>
      <ul className="mt-3 space-y-1 text-xs">
        {OUTCOMES.map((outcome) => (
          <li key={outcome} className="flex gap-2 leading-4">
            <span className="leading-4">
              <Swatch outcome={outcome} />
            </span>
            <span>
              <span className="font-medium">{t(`outcome.${outcome}.label`)}</span>{" "}
              <span className="text-ink-muted">{t(`outcome.${outcome}.hint`)}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 divide-y divide-line border-y border-line">
        {languages.map(({ lang, suites: own }) => {
          const wrong = countsOf(own).wrong;
          const actions = own.reduce((sum, suite) => sum + suite.wrong_action, 0);
          return (
            <section key={lang} className="py-5">
              <h4 className="font-semibold">{t(`language.${lang}`)}</h4>
              <div className="mt-3 grid gap-x-10 gap-y-6 sm:grid-cols-2">
                {own.map((suite) => (
                  <UnreadSuite key={suite.file} suite={suite} />
                ))}
              </div>
              {wrong > 0 && (
                <p className="mt-4 max-w-[68ch] text-ink-muted">
                  {t("unread.wrong_action", { wrong, actions })}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}

const COLUMNS = ["total", ...OUTCOMES] as const;

/** Fica por último e sem cor: são as frases que as regras já conheciam. */
function Development({ report: { suites, slots } }: { report: EvalReport }) {
  const t = useTranslations("how.evals");
  const languages = developmentByLanguage(suites);
  const own = suites.filter(({ role }) => role === "development");
  const { right, total } = countsOf(own);
  const strict = own.reduce((sum, suite) => sum + suite.strict_correct, 0);

  return (
    <section>
      <h3 id="development-sets" className="font-semibold">
        {t("development.title")}
      </h3>
      <p className="mt-1 max-w-[68ch]">{t("development.text")}</p>
      {languages.length > 0 && (
        <table
          aria-labelledby="development-sets"
          className="mt-3 w-full border-y border-line text-left"
        >
          <thead className="align-bottom text-xs text-ink-muted">
            <tr>
              <td />
              {COLUMNS.map((name) => (
                <th
                  key={name}
                  scope="col"
                  className="py-2 pl-2 pr-0 text-right font-medium sm:pl-4"
                >
                  {t(`development.column.${name}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line border-t border-line">
            {languages.map(({ lang, counts }) => (
              <tr key={lang} className="align-baseline">
                <th scope="row" className="px-0 py-2 font-normal">
                  {t(`language.${lang}`)}
                </th>
                {COLUMNS.map((name) => (
                  <td key={name} className="py-2 pl-2 pr-0 text-right tabular-nums sm:pl-4">
                    {t("count", { value: counts[name] })}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-3 max-w-[68ch] space-y-2 text-ink-muted">
        {strict < right && <p>{t("development.strict", { strict, right, total })}</p>}
        {slots && (
          <p>
            {t("slots", { correct: slots.correct, total: slots.total, wrong: slots.wrong_values })}
          </p>
        )}
      </div>
    </section>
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
  const { conversations } = report;

  return (
    <div className="space-y-8 text-sm leading-relaxed">
      <Unread suites={report.suites} />
      {conversations && <ConversationResults report={conversations} />}
      <Development report={report} />

      <div className="max-w-[68ch] space-y-2">
        <h3 className="font-semibold">{t("misses_title")}</h3>
        {misses.length > 0 ? <Misses misses={misses} /> : <p>{t("no_misses")}</p>}
        {withheld > 0 && <p>{t("withheld", { count: withheld })}</p>}
      </div>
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
