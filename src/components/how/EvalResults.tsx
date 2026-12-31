"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CODE } from "@/components/site/links";
import { ExternalLink } from "@/components/site/ProjectLinks";
import { Disclosure } from "@/components/ui/Fold";
import { useRemote } from "@/hooks/useRemote";
import { cn } from "@/lib/utils";
import { demoApi } from "@/services/demo.service";
import type { EvalReport, EvalSuite } from "@/types/evals";
import { ConversationResults } from "./ConversationResults";
import {
  OUTCOMES,
  countsOf,
  developmentByLanguage,
  nameOf,
  percent,
  publishedMisses,
  unreadByLanguage,
  withheldMisses,
  type Counts,
  type Miss,
} from "./evalSummary";
import { RemoteNotice } from "./RemoteNotice";
import { Text } from "./Section";

/** Escuro é o que a regra acertou, claro o que ela deixou em aberto e vermelho o que errou. */
const FILL = {
  right: "forced-fill bg-ink",
  abstained: "bg-band forced-colors:border",
  wrong: "bg-fail forced-colors:border-[3px]",
};

/** O texto que acompanha um número: a margem, a ressalva, o que ele não diz. */
function Note({ children }: { children: ReactNode }) {
  return <p className="max-w-[45em] text-sm text-ink-2">{children}</p>;
}

/** Desenho: os mesmos números estão escritos logo abaixo. */
function OutcomeBar({ counts }: { counts: Counts }) {
  return (
    <div className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
      {OUTCOMES.filter((outcome) => counts[outcome] > 0).map((outcome) => (
        <div key={outcome} className={FILL[outcome]} style={{ flex: `${counts[outcome]} 0 0` }} />
      ))}
    </div>
  );
}

/** Um conjunto que ninguém leu: a barra inteira são todas as frases, e as três partes têm nome. */
function UnreadSuite({ suite }: { suite: EvalSuite }) {
  const t = useTranslations("how.evals");
  const counts = countsOf([suite]);
  const { unseen, wrong_ceiling: ceiling } = suite;

  return (
    <div>
      <p className="tabular-nums">
        {t.rich("unread.understood", {
          value: percent(counts.right, counts.total),
          big: (value) => <strong className="text-4xl font-semibold">{value}</strong>,
        })}
      </p>
      <OutcomeBar counts={counts} />
      <dl className="mt-2">
        {OUTCOMES.map((outcome) => (
          <div key={outcome} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-line py-2.5">
            <dt className="flex items-baseline gap-2">
              <span aria-hidden="true" className={cn("h-2.5 w-2.5 shrink-0 rounded-full", FILL[outcome])} />
              {t(`outcome.${outcome}.label`)}
            </dt>
            <dd className="ml-auto flex gap-x-3 whitespace-nowrap tabular-nums">
              <span>{t("share", { count: counts[outcome], total: counts.total })}</span>
              <span className="w-[3.4em] text-right font-semibold">
                {t("percent", { value: percent(counts[outcome], counts.total) })}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 space-y-1">
        <Note>{t(`unread.${nameOf(suite)}`)}</Note>
        {unseen && (
          <Note>
            {t("unread.unseen", {
              correct: unseen.correct,
              total: unseen.total,
              value: percent(unseen.correct, unseen.total),
            })}
          </Note>
        )}
        {ceiling < 100 && (
          <Note>{t("unread.ceiling", { value: ceiling, total: counts.total })}</Note>
        )}
      </div>
    </div>
  );
}

type LanguageSuites = ReturnType<typeof unreadByLanguage>[number];

/** Os conjuntos de um idioma que não são o mais confiável, e o que os erros de todos eles pediriam. */
function OtherSuites({ lang, suites }: LanguageSuites) {
  const t = useTranslations("how.evals");
  const { wrong } = countsOf(suites);
  const actions = suites.reduce((sum, suite) => sum + suite.wrong_action, 0);
  return (
    <section className="space-y-7">
      <h4 className="-mb-5 font-semibold">{t(`language.${lang}`)}</h4>
      {suites.slice(1).map((suite) => (
        <UnreadSuite key={suite.file} suite={suite} />
      ))}
      {wrong > 0 && <p>{t("unread.wrong_action", { wrong, actions })}</p>}
    </section>
  );
}

/** O conjunto mais confiável fica à vista, um idioma ao lado do outro. Os outros, para quem abrir. */
function Unread({ suites }: { suites: EvalSuite[] }) {
  const t = useTranslations("how.evals");
  const languages = unreadByLanguage(suites);
  if (languages.length === 0) return null;

  return (
    <section>
      <h3 className="mb-1 text-xl font-semibold">{t("unread.title")}</h3>
      <Text>{t("unread.text")}</Text>
      <div className="mt-5 grid grid-cols-1 gap-x-12 gap-y-8 md:grid-cols-2">
        {languages.map(({ lang, suites: [first] }) => (
          <section key={lang}>
            <h4 className="font-semibold">{t(`language.${lang}`)}</h4>
            <UnreadSuite suite={first} />
          </section>
        ))}
      </div>
      <ul className="mb-2 mt-5 space-y-1">
        {OUTCOMES.map((outcome) => (
          <li key={outcome}>
            <Note>
              <strong className="font-semibold text-ink">{t(`outcome.${outcome}.label`)}</strong>
              {`: ${t(`outcome.${outcome}.hint`)}.`}
            </Note>
          </li>
        ))}
      </ul>
      <Disclosure summary={t("unread.others")}>
        <div className="grid grid-cols-1 gap-x-12 gap-y-8 md:grid-cols-2">
          {languages.map((language) => (
            <OtherSuites key={language.lang} {...language} />
          ))}
        </div>
      </Disclosure>
    </section>
  );
}

const COLUMNS = ["total", ...OUTCOMES] as const;
/** No celular o idioma vai em cima dos números dele, e com letra muito grande eles ficam dois a dois. */
const ROW =
  "max-sm:grid max-sm:grid-cols-[repeat(auto-fit,minmax(4rem,1fr))] max-sm:items-end max-sm:gap-x-2";

/** Fica fechado e sem cor: são as frases que as regras já conheciam. */
function Development({ report: { suites, slots } }: { report: EvalReport }) {
  const t = useTranslations("how.evals");
  const languages = developmentByLanguage(suites);
  const own = suites.filter(({ role }) => role === "development");
  const { right, total } = countsOf(own);
  const strict = own.reduce((sum, suite) => sum + suite.strict_correct, 0);

  return (
    <Disclosure summary={t("development.title")}>
      <div className="space-y-4">
        <Text>{t("development.text")}</Text>
        {languages.length > 0 && (
          <table
            role="table"
            aria-label={t("development.title")}
            className="w-full max-w-[40em] text-left max-sm:block"
          >
            <thead role="rowgroup" className="align-bottom text-sm text-ink-2 max-sm:block">
              <tr role="row" className={`border-b border-line ${ROW}`}>
                <td role="cell" className="max-sm:hidden" />
                {COLUMNS.map((name) => (
                  <th
                    key={name}
                    role="columnheader"
                    scope="col"
                    className="p-0 pb-2 font-normal sm:pl-4 sm:text-right"
                  >
                    {t(`development.column.${name}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup" className="max-sm:block">
              {languages.map(({ lang, counts }) => (
                <tr
                  key={lang}
                  role="row"
                  className={`border-b border-line align-baseline ${ROW}`}
                >
                  <th
                    role="rowheader"
                    scope="row"
                    className="px-0 py-2.5 font-normal max-sm:col-span-full max-sm:pb-0"
                  >
                    {t(`language.${lang}`)}
                  </th>
                  {COLUMNS.map((name) => (
                    <td
                      key={name}
                      role="cell"
                      className="px-0 py-2.5 font-semibold tabular-nums sm:pl-4 sm:text-right"
                    >
                      {t("count", { value: counts[name] })}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {strict < right && <Note>{t("development.strict", { strict, right, total })}</Note>}
        {slots && (
          <Note>
            {t("slots", { correct: slots.correct, total: slots.total, wrong: slots.wrong_values })}
          </Note>
        )}
      </div>
    </Disclosure>
  );
}

function Misses({ misses }: { misses: Miss[] }) {
  const t = useTranslations("how.evals");
  return (
    <Disclosure summary={t("show_misses", { count: misses.length })}>
      <ul className="space-y-4">
        {misses.map(({ text, lang, expected, found }, index) => (
          <li key={index}>
            {/* Sem o idioma, o leitor de tela lê a frase em português com a voz inglesa. */}
            <p lang={lang}>{t("quoted", { text })}</p>
            <p className="text-sm text-ink-2 [overflow-wrap:anywhere]">
              {found === null ? t("miss_abstained", { expected }) : t("miss", { expected, found })}
            </p>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}

function Report({ report }: { report: EvalReport }) {
  const t = useTranslations("how.evals");
  const misses = publishedMisses(report);
  const withheld = withheldMisses(report.suites);
  const { conversations } = report;

  return (
    <div className="space-y-12 pt-4">
      <Unread suites={report.suites} />
      {conversations && <ConversationResults report={conversations} />}
      <section className="space-y-2">
        <h3 className="text-xl font-semibold">{t("misses_title")}</h3>
        {misses.length > 0 ? <Misses misses={misses} /> : <Text>{t("no_misses")}</Text>}
        {withheld > 0 && <Text>{t("withheld", { count: withheld })}</Text>}
      </section>
      <div>
        <Development report={report} />
        <Disclosure summary={t("made.title")}>
          <Text>{t("made.text")}</Text>
        </Disclosure>
      </div>
    </div>
  );
}

/** GET /api/demo/evals: o relatório que o CI gera, sem arredondar a favor. */
export function EvalResults() {
  const t = useTranslations("how.evals");
  const remote = useRemote(demoApi.getEvals);
  return remote.value ? (
    <>
      <Text>
        {t.rich("country", {
          report: (text) => <ExternalLink href={CODE.evals_us}>{text}</ExternalLink>,
        })}
      </Text>
      <Report report={remote.value} />
    </>
  ) : (
    <RemoteNotice remote={remote} missing={t("missing")} />
  );
}
