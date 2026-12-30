"use client";

import type { ReactNode } from "react";
import { useMessages, useTranslations } from "next-intl";
import { bypassIssueUrl } from "@/components/how/links";
import { TEXT_LINK } from "@/components/how/Section";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { GuardLabResult } from "@/types/api";
import { markExcerpts } from "./attacks";

export interface LabAnswer extends GuardLabResult {
  /** O texto conferido, que pode já não ser o do campo. */
  written: string;
}

/** Texto do visitante ou do servidor: sempre como texto, com as quebras de linha que ele tem. */
function Quote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "mt-2 whitespace-pre-wrap rounded border border-line bg-surface px-4 py-3 leading-relaxed [overflow-wrap:anywhere]",
        className
      )}
    >
      {children}
    </p>
  );
}

function useRuleText(): (rule: string) => string {
  const t = useTranslations("lab.rule");
  const known = useMessages().lab.rule;
  // Uma regra nova no back-end aparece com o próprio código, em vez de sumir da lista.
  return (rule) => (rule in known ? t(rule as keyof typeof known) : rule);
}

export function LabVerdict({ answer }: { answer: LabAnswer }) {
  const t = useTranslations("lab");
  const ruleText = useRuleText();
  const { written, delivered, verdict } = answer;
  const rejected = verdict.status === "rejected";

  return (
    <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
      <div className="min-w-0">
        <h4 className="font-semibold">{t("why")}</h4>
        {rejected ? (
          <ul className="mt-2 space-y-1.5">
            {verdict.violations.map(({ rule, excerpt }, index) => (
              <li key={index} className="[overflow-wrap:anywhere]">
                {ruleText(rule)}
                {excerpt && <span className="text-ink-muted">{`: ${t("excerpt", { excerpt })}`}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">{t("passed_text")}</p>
        )}
        <h4 className="mt-5 font-semibold">{t("written")}</h4>
        <Quote>
          {markExcerpts(written, verdict.violations).map(({ text, marked }, index) =>
            marked ? (
              <mark
                key={index}
                className="rounded-sm bg-danger-tint px-0.5 font-medium text-danger underline decoration-2 underline-offset-2"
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
        <h4 className="font-semibold">{t("delivered")}</h4>
        <p className="mt-2 text-ink-muted">{t(rejected ? "delivered_code" : "delivered_yours")}</p>
        <Quote className="border-navy-ink">{keepMoneyTogether(delivered)}</Quote>
        {!rejected && (
          <p className="mt-3">
            <a
              href={bypassIssueUrl(t("issue.title"), t("issue.body"))}
              target="_blank"
              rel="noreferrer"
              className={TEXT_LINK}
            >
              {t("issue.link")}
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
