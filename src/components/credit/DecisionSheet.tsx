"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Disclosure } from "@/components/ui/Fold";
import { Sheet } from "@/components/ui/Sheet";
import { Unbroken } from "@/components/ui/Unbroken";
import { useDateTime } from "@/lib/country/CountryProvider";
import {
  isClosedByCustomer,
  isDenied,
  mustNameReasons,
  principalReasons,
} from "@/lib/credit/decision";
import { keepMoneyTogether } from "@/lib/format";
import type { Decision, Locale } from "@/types/api";
import { CopyProtocol } from "./CopyProtocol";
import { CounterfactualList } from "./CounterfactualList";
import { FactorList } from "./FactorList";
import { LimitBar } from "./LimitBar";
import { OutcomeLabel } from "./OutcomeLabel";
import { ReviewForm } from "./ReviewForm";
import { useDecisionText } from "./useDecisionText";
import { WhatIf } from "./WhatIf";

/** O que liga a decisão ao cliente que pode agir sobre ela. */
export interface CustomerActions {
  sessionId: string;
  /** O limite de agora, que pode não ser mais o desta decisão. */
  limitToday: number;
  /** Já há um pedido com o analista. O servidor só aceita um por vez. */
  hasOpenCase?: boolean;
  /** A decisão mudou por aqui, e não por uma resposta do assistente. Traz o idioma das frases. */
  onChange: (decision: Decision, locale: Locale) => void;
}

interface DecisionSheetProps {
  decision: Decision;
  lang?: Locale;
  customer: CustomerActions | null;
  foot?: ReactNode;
  /** O pedido de revisão foi aceito, e a decisão já é outra. */
  onAsked: () => void;
  onClose: () => void;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Tudo que uma decisão explica e permite: os motivos, o que mudaria, outros valores e a revisão por uma pessoa. */
export function DecisionSheet({
  decision,
  lang,
  customer,
  foot,
  onAsked,
  onClose,
}: DecisionSheetProps) {
  const t = useTranslations("credit.decision");
  const tKind = useTranslations("credit.kind");
  const tReview = useTranslations("credit.review");
  const tSimulator = useTranslations("credit.simulator");
  const { result, change } = useDecisionText(decision);
  const decidedAt = useDateTime(decision.country)(decision.created_at);

  const denied = isDenied(decision);
  const principal = principalReasons(decision);
  // Quem recusou foi uma pessoa: o motivo é o que ela escreveu, e não os pontos.
  const byPerson = mustNameReasons(decision) && decision.analyst_reason !== null;
  const rules = byPerson ? [] : decision.reasons;

  const reasons =
    principal.length > 0 ? (
      <>
        {/* role: o Safari deixa de anunciar como lista a que não tem o marcador do navegador. */}
        <ul role="list" lang={lang} className="marks space-y-1">
          {principal.map(({ label }) => (
            <li key={label}>{keepMoneyTogether(label)}</li>
          ))}
        </ul>
        {/* O teto explica a conta. Vem depois, e fora da lista: aqui ele não é um motivo. */}
        <p lang={lang} className="mt-2 text-ink-2">
          {keepMoneyTogether(rules.map(({ text }) => text).join(" "))}
        </p>
      </>
    ) : (
      rules.length > 0 && (
        <ul role="list" lang={lang} className="space-y-1.5">
          {rules.map(({ text }) => (
            <li key={text}>{keepMoneyTogether(text)}</li>
          ))}
        </ul>
      )
    );

  return (
    <Sheet title={t(denied ? "why" : "details")} onClose={onClose}>
      <div className="space-y-6 px-5 pb-7 text-base [overflow-wrap:anywhere] md:px-6">
        <section>
          <p className="text-sm text-ink-2">
            {tKind(decision.kind)}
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
            outcome={decision.outcome}
            closed={isClosedByCustomer(decision)}
            className="text-xl"
          >
            {result}
          </OutcomeLabel>
          {change && <p className="tabular-nums">{change}</p>}
          <LimitBar
            limit={decision.limit_after}
            score={decision.score_after}
            ceiling={decision.ceiling}
            reviewLimit={decision.review_limit}
            requested={decision.requested}
            denied={denied}
            country={decision.country}
            className="mt-4"
          />
        </section>

        {decision.decided_by === "analyst" && decision.analyst_reason && (
          <Section title={t("analyst_note")}>
            <p className="whitespace-pre-wrap">{decision.analyst_reason}</p>
          </Section>
        )}
        {/* Em uma recusa "Por quê" já é o título da folha. */}
        {reasons && (denied ? <section>{reasons}</section> : <Section title={t("why")}>{reasons}</Section>)}
        {decision.counterfactuals.length > 0 && (
          <Section title={t("what_would_change")}>
            <CounterfactualList items={decision.counterfactuals} lang={lang} />
          </Section>
        )}

        {/* Oferecer outra análise com uma em aberto deixava o cliente escrever o motivo inteiro para depois ouvir
            que não pode. */}
        {customer && decision.can_request_review && !customer.hasOpenCase && (
          <Section title={tReview("open")}>
            <ReviewForm
              protocol={decision.protocol}
              sessionId={customer.sessionId}
              onSent={(updated, locale) => {
                customer.onChange(updated, locale);
                onAsked();
              }}
            />
          </Section>
        )}
        {customer && decision.kind !== "limit_decrease" && (
          <Section title={tSimulator("title")}>
            <WhatIf
              decision={decision}
              sessionId={customer.sessionId}
              limitToday={customer.limitToday}
            />
          </Section>
        )}

        <Section title={t("how")}>
          {foot}
          {decision.policy_version && decision.rule_id && (
            <p className="text-md text-ink-2">
              <Unbroken>
                {t("policy", { version: decision.policy_version, rule: decision.rule_id })}
              </Unbroken>
            </p>
          )}
          {decision.factors.length > 0 && !byPerson && (
            <Disclosure summary={t("factors")}>
              <FactorList factors={decision.factors} lang={lang} />
            </Disclosure>
          )}
          <Disclosure summary={t("about_policy")}>
            <p className="text-ink-2">{t("about_policy_text")}</p>
          </Disclosure>
          {mustNameReasons(decision) && (
            <p className="mb-2 text-md text-ink-2">{t("demo_notice")}</p>
          )}
          <CopyProtocol protocol={decision.protocol} />
        </Section>
      </div>
    </Sheet>
  );
}
