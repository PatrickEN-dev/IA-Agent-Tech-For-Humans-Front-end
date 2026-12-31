"use client";

import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useNeutralReason } from "@/components/review/useNeutralReason";
import { Disclosure } from "@/components/ui/Fold";
import { Unbroken } from "@/components/ui/Unbroken";
import { useDateTime } from "@/lib/country/CountryProvider";
import { isClosedByCustomer, isDenied } from "@/lib/credit/decision";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Decision } from "@/types/api";
import { CopyProtocol } from "./CopyProtocol";
import { CounterfactualList } from "./CounterfactualList";
import { FactorList } from "./FactorList";
import { LimitBar } from "./LimitBar";
import { OutcomeLabel } from "./OutcomeLabel";
import { useDecisionText } from "./useDecisionText";

interface DecisionCardProps {
  decision: Decision;
  /** Sempre: os botões do cliente ficam no balão e na folha dele. */
  readOnly?: true;
  /** "Seu score" falaria do score de quem analisa: os motivos vêm sem dizer de quem ele é. */
  forAnalyst?: boolean;
  /** Sem o bloco cinza, para quem já está em um. */
  bare?: boolean;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="mb-1 font-semibold">{title}</h3>
      <div className="max-w-[36em]">{children}</div>
    </section>
  );
}

/** A decisão inteira em uma página, como na mesa de crédito. Na conversa ela é um balão (ver DecisionBubble). */
export function DecisionCard({ decision, forAnalyst, bare }: DecisionCardProps) {
  const t = useTranslations("credit.decision");
  const tKind = useTranslations("credit.kind");
  const tDesk = useTranslations("review.case");
  const id = useId();
  const [kindId, resultId] = [`${id}-kind`, `${id}-result`];
  const neutralReason = useNeutralReason(decision);
  const { result, change } = useDecisionText(decision);
  const decidedAt = useDateTime(decision.country)(decision.created_at);

  return (
    <article
      aria-labelledby={`${kindId} ${resultId}`}
      className={cn("min-w-0 break-words", !bare && "paper p-5")}
    >
      <p className="text-sm text-ink-2">
        <span id={kindId}>{tKind(decision.kind)}</span>
        {decidedAt && (
          <>
            {", "}
            <time dateTime={decision.created_at} className="tabular-nums">
              {decidedAt}
            </time>
          </>
        )}
      </p>
      <OutcomeLabel
        as="h2"
        id={resultId}
        outcome={decision.outcome}
        closed={isClosedByCustomer(decision)}
        className="text-xl"
      >
        {result}
      </OutcomeLabel>
      {change && <p className="tabular-nums">{change}</p>}
      {decision.origin === "external_agent" && (
        <p className="text-sm text-ink-2">{t("external_agent")}</p>
      )}
      <LimitBar
        limit={decision.limit_after}
        score={decision.score_after}
        ceiling={decision.ceiling}
        reviewLimit={decision.review_limit}
        requested={decision.requested}
        denied={isDenied(decision)}
        requestedClassName="text-[length:min(1.5rem,7.5vw)]"
        country={decision.country}
        className="mt-4"
      />

      {decision.decided_by === "analyst" && decision.analyst_reason && (
        <Section title={t("analyst_note")}>
          <p className="whitespace-pre-wrap">{decision.analyst_reason}</p>
        </Section>
      )}
      {decision.reasons.length > 0 && (
        <Section title={t("why")}>
          {/* role: o Safari deixa de anunciar como lista a que não tem o marcador do navegador. */}
          <ul role="list" className="space-y-1.5">
            {decision.reasons.map(({ code, text }) => (
              <li key={text}>{keepMoneyTogether((forAnalyst && neutralReason(code)) || text)}</li>
            ))}
          </ul>
        </Section>
      )}
      {decision.counterfactuals.length > 0 && (
        <Section title={forAnalyst ? tDesk("would_change") : t("what_would_change")}>
          <CounterfactualList items={decision.counterfactuals} />
        </Section>
      )}

      <div className="mt-4">
        {decision.factors.length > 0 && (
          <Disclosure summary={t("factors")}>
            <FactorList factors={decision.factors} />
          </Disclosure>
        )}
        <Disclosure summary={t("about_policy")}>
          <p className="max-w-[36em]">{t("about_policy_text")}</p>
        </Disclosure>
      </div>

      <footer className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line pt-3.5 text-md text-ink-2">
        {decision.policy_version && decision.rule_id && (
          <p>
            <Unbroken>
              {t("policy", { version: decision.policy_version, rule: decision.rule_id })}
            </Unbroken>
          </p>
        )}
        <CopyProtocol protocol={decision.protocol} />
      </footer>
    </article>
  );
}
