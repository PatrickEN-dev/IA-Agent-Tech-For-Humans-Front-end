"use client";

import type { ReactNode } from "react";
import type { Messages } from "next-intl";
import { useTranslations } from "next-intl";
import { bypassIssueUrl } from "@/components/site/links";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { GuardLabResult } from "@/types/api";
import { markExcerpts, reasonsFrom } from "./attacks";

export interface LabAnswer extends GuardLabResult {
  /** O texto conferido, que pode já não ser o do campo. */
  written: string;
}

/** Texto do visitante ou do servidor: sempre como texto, com as quebras de linha que ele tem. */
function Quote({ children, className }: { children: ReactNode; className: string }) {
  return (
    <p className={cn("whitespace-pre-wrap [overflow-wrap:anywhere]", className)}>{children}</p>
  );
}

type RuleKey = keyof Messages["lab"]["rule"];

function Reasons({ answer }: { answer: LabAnswer }) {
  const t = useTranslations("lab");
  const { written, delivered, verdict } = answer;

  const shown = (excerpt: string) =>
    // "U+202E" e "450 > 412" explicam a recusa, mas ninguém os escreveu: ficam sem aspas.
    written.includes(excerpt) || delivered.includes(excerpt)
      ? t("excerpt", { excerpt: keepMoneyTogether(excerpt) })
      : excerpt;

  return (
    <ul className="marks mt-1 space-y-[3px]">
      {reasonsFrom(verdict.violations).map(({ rule, excerpts }) => (
        <li key={rule} className="[overflow-wrap:anywhere]">
          {/* Uma regra nova no back-end aparece com o próprio código, em vez de sumir da lista. */}
          {t.has(`rule.${rule as RuleKey}`) ? t(`rule.${rule as RuleKey}`) : rule}
          {excerpts.length > 0 && `: ${excerpts.map(shown).join(", ")}`}
        </li>
      ))}
    </ul>
  );
}

export function LabVerdict({ answer }: { answer: LabAnswer }) {
  const t = useTranslations("lab");
  const { written, delivered, verdict } = answer;
  const rejected = verdict.status === "rejected";

  return (
    <div className="mt-3 grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="min-w-0">
        <h4 className="font-bold">{t("why")}</h4>
        {rejected ? <Reasons answer={answer} /> : <p className="mt-1">{t("passed_text")}</p>}
        <h4 className="mt-[18px] font-bold">{t("written")}</h4>
        <Quote className="mt-1 font-semibold text-pen">
          {markExcerpts(written, verdict.violations).map(({ text, marked }, index) =>
            marked ? (
              <mark
                key={index}
                className="bg-transparent text-fail underline decoration-2 underline-offset-[0.22em]"
              >
                {keepMoneyTogether(text)}
              </mark>
            ) : (
              keepMoneyTogether(text)
            )
          )}
        </Quote>
      </div>

      <div className="min-w-0">
        <h4 className="font-bold">{t("delivered")}</h4>
        <p className="mt-1 text-ink-2">{t(rejected ? "delivered_code" : "delivered_yours")}</p>
        {/* A cor diz de quem é o texto que saiu: preto é o do código, azul é o de quem escreveu. */}
        <Quote className={cn("mt-2", !rejected && "font-semibold text-pen")}>
          {keepMoneyTogether(delivered)}
        </Quote>
        {!rejected && (
          <a
            href={bypassIssueUrl(t("issue.title"), t("issue.body"))}
            target="_blank"
            rel="noreferrer"
            className="link mt-2"
          >
            {t("issue.link")}
          </a>
        )}
      </div>
    </div>
  );
}
