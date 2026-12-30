"use client";

import { useId, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatDateTime, formatMoney, keepMoneyTogether } from "@/lib/format";
import type { Decision, Locale } from "@/types/api";
import { useNeutralReason } from "@/components/review/useNeutralReason";
import { CopyProtocol } from "./CopyProtocol";
import { CounterfactualList } from "./CounterfactualList";
import { DecisionActions, type CustomerActions } from "./DecisionActions";
import { Disclosure } from "./Disclosure";
import { FactorList } from "./FactorList";
import { LimitBar } from "./LimitBar";
import { OutcomeLabel } from "./OutcomeLabel";

type DecisionCardProps = {
  decision: Decision;
  /** Idioma das frases do back-end, quando não é o da tela. */
  lang?: Locale;
} & (
  | {
      /** O comprovante inteiro, sem os botões: ninguém está identificado, ou quem lê é o analista. */
      readOnly: true;
      /** Na mesa de crédito: "seu score" falaria do score de quem analisa. */
      forAnalyst?: boolean;
    }
  | ({ readOnly?: false; forAnalyst?: false } & CustomerActions)
);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

/** Os motivos de um pedido que terminou por um ato do cliente, e não por uma recusa. */
const CLOSED_BY_CUSTOMER = new Set([
  "WITHDRAWN_BY_CUSTOMER",
  "SUPERSEDED_BY_DECREASE",
  "SUPERSEDED_BY_INCREASE",
]);

/** O que a decisão mudou, em uma linha. Nada quando não mudou nada. */
function useChange(decision: Decision): string | null {
  const t = useTranslations("credit.decision");
  const locale = useLocale();
  const { limit_before, limit_after, score_before, score_after } = decision;

  if (limit_before !== limit_after) {
    return t("limit_change", {
      from: formatMoney(limit_before, locale),
      to: formatMoney(limit_after, locale),
    });
  }
  if (score_before !== score_after) {
    return t("score_change", { from: score_before, to: score_after });
  }
  return null;
}

/** O comprovante de uma decisão de crédito: o que foi decidido, por qual regra e o que mudaria. */
export function DecisionCard(props: DecisionCardProps) {
  const { decision, lang, forAnalyst } = props;
  const t = useTranslations("credit.decision");
  const tKind = useTranslations("credit.kind");
  const tOutcome = useTranslations("credit.outcome");
  const locale = useLocale();
  const titleId = useId();
  const tDesk = useTranslations("review.case");
  const neutralReason = useNeutralReason(decision);
  const change = useChange(decision);
  const closed = decision.reasons.some((reason) => CLOSED_BY_CUSTOMER.has(reason.code));
  const decidedAt = formatDateTime(decision.created_at, locale);

  return (
    <article
      aria-labelledby={titleId}
      className="w-full break-words rounded border border-line-strong bg-surface text-sm leading-relaxed text-ink"
    >
      <header className="px-4 pb-1 pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 id={titleId} className="text-ink-muted">
            {tKind(decision.kind)}
          </h2>
          {decidedAt && (
            <time dateTime={decision.created_at} className="text-xs tabular-nums text-ink-muted">
              {decidedAt}
            </time>
          )}
        </div>
        <OutcomeLabel outcome={decision.outcome} closed={closed} className="mt-1">
          {closed ? t("closed") : tOutcome(decision.outcome)}
        </OutcomeLabel>
        {change && <p className="mt-0.5 tabular-nums">{change}</p>}
        {decision.origin === "external_agent" && (
          <p className="mt-0.5 text-ink-muted">{t("external_agent")}</p>
        )}
        <CopyProtocol protocol={decision.protocol} />
      </header>

      <div className="border-t border-line px-4 pb-2 pt-3">
        <LimitBar
          limit={decision.limit_after}
          score={decision.score_after}
          ceiling={decision.ceiling}
          reviewLimit={decision.review_limit ?? null}
          requested={decision.requested}
        />
      </div>

      {(decision.reasons.length > 0 || decision.counterfactuals.length > 0) && (
        <div className="space-y-4 border-t border-line px-4 py-3">
          {decision.reasons.length > 0 && (
            <Section title={t("why")}>
              <ul className="space-y-1">
                {decision.reasons.map((reason) => {
                  const neutral = forAnalyst ? neutralReason(reason.code) : null;
                  return (
                    <li key={reason.text} lang={neutral === null ? lang : undefined}>
                      {neutral ?? keepMoneyTogether(reason.text)}
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}
          {decision.counterfactuals.length > 0 && (
            <Section title={forAnalyst ? tDesk("would_change") : t("what_would_change")}>
              <CounterfactualList items={decision.counterfactuals} lang={lang} />
            </Section>
          )}
        </div>
      )}

      {decision.decided_by === "analyst" && (
        <div className="border-t border-line px-4 py-3">
          <Section title={t("analyst")}>
            {decision.analyst_reason && (
              <p className="whitespace-pre-wrap">{decision.analyst_reason}</p>
            )}
          </Section>
        </div>
      )}

      {!props.readOnly && (
        <DecisionActions
          decision={decision}
          sessionId={props.sessionId}
          limitToday={props.limitToday}
          hasOpenCase={props.hasOpenCase}
          onChange={props.onChange}
        />
      )}

      <footer className="divide-y divide-line border-t border-line px-4">
        {decision.factors.length > 0 && (
          <Disclosure summary={t("factors")}>
            <FactorList factors={decision.factors} lang={lang} />
          </Disclosure>
        )}
        <Disclosure summary={t("about_policy")}>
          <p className="text-ink-muted">{t("about_policy_text")}</p>
        </Disclosure>
        {decision.policy_version && decision.rule_id && (
          <p className="py-2.5 text-xs text-ink-muted">
            {t("policy", { version: decision.policy_version, rule: decision.rule_id })}
          </p>
        )}
      </footer>
    </article>
  );
}
