"use client";

import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useNeutralReason } from "@/components/review/useNeutralReason";
import { FoldButton } from "@/components/ui/Fold";
import { Unbroken } from "@/components/ui/Unbroken";
import { useDateTime, useMoney } from "@/lib/country/CountryProvider";
import { COUNTRIES } from "@/lib/country/table";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Decision, Locale } from "@/types/api";
import { CopyProtocol } from "./CopyProtocol";
import { CounterfactualList } from "./CounterfactualList";
import { DecisionActions, type CustomerActions } from "./DecisionActions";
import { FactorList } from "./FactorList";
import { LimitBar, LimitSwatch } from "./LimitBar";
import { OutcomeLabel } from "./OutcomeLabel";

type DecisionCardProps = {
  decision: Decision;
  /** Idioma das frases do back-end, quando não é o da tela. */
  lang?: Locale;
  /** Abaixo da linha tracejada, antes do protocolo: quem decidiu e em quanto tempo. */
  foot?: ReactNode;
  /**
   * Sem a folha, para quem já está em uma, como a mesa de crédito. As partes ficam soltas no lugar em que o
   * cartão está. Se ele for uma grade, elas são as áreas `dec` (resultado e valores), `body` (motivos) e `auth`
   * (protocolo), e o valor pedido entra na legenda da barra, porque o título é de outra coisa.
   */
  bare?: boolean;
  /** Entre os motivos e o protocolo. */
  children?: ReactNode;
} & (
  | {
      /** O comprovante inteiro, sem os botões: ninguém está identificado, ou quem lê é o analista. */
      readOnly: true;
      /** Na mesa de crédito: "seu score" falaria do score de quem analisa. */
      forAnalyst?: boolean;
    }
  | ({ readOnly?: false; forAnalyst?: false } & CustomerActions)
);

/*
  As duas colunas do corpo, o nome da parte e o texto dela. Pela largura do cartão, e não da tela: ele aparece
  na conversa e na mesa de crédito. Quem precisa de mais lugar para os nomes troca `--label`.
*/
const COLUMNS =
  "[@container_(min-width:40rem)]:grid [@container_(min-width:40rem)]:grid-cols-[var(--label,8.75rem)_minmax(0,1fr)] [@container_(min-width:40rem)]:gap-x-6";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={cn("mt-6 md:mt-[26px]", COLUMNS)}>
      <h3 className="mb-0.5 font-bold">{title}</h3>
      <div className="max-w-[36em]">{children}</div>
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
  const money = useMoney(decision.country);
  const { limit_before, limit_after, score_before, score_after } = decision;

  if (limit_before !== limit_after) {
    return t("limit_change", { from: money(limit_before), to: money(limit_after) });
  }
  if (score_before !== score_after) {
    return t("score_change", { from: score_before, to: score_after });
  }
  return null;
}

/** O valor pedido, na mesma linha do resultado. Em um cartão estreito é a primeira linha da legenda. */
function Asked({ value, className }: { value: string; className: string }) {
  const t = useTranslations("credit.bar");
  return (
    <dl className="mt-2.5 basis-full [@container_(min-width:34rem)]:mt-0 [@container_(min-width:34rem)]:basis-auto">
      <div className="flex flex-wrap items-center justify-between gap-x-2.5 [@container_(min-width:34rem)]:block">
        <dt className="flex items-center gap-2.5 [@container_(min-width:34rem)]:justify-end [@container_(min-width:34rem)]:gap-1 [@container_(min-width:34rem)]:text-sm [@container_(min-width:34rem)]:text-ink-2">
          <LimitSwatch of="requested" />
          {t("requested")}
        </dt>
        <dd
          className={cn(
            "ml-auto max-w-full text-right font-bold tabular-nums tracking-[-0.022em] text-pen",
            className
          )}
        >
          {value}
        </dd>
      </div>
    </dl>
  );
}

/** O comprovante de uma decisão de crédito: o que foi decidido, por qual regra e o que mudaria. */
export function DecisionCard(props: DecisionCardProps) {
  const { decision, lang, foot, bare = false, forAnalyst, children } = props;
  const t = useTranslations("credit.decision");
  const tKind = useTranslations("credit.kind");
  const tOutcome = useTranslations("credit.outcome");
  const tDesk = useTranslations("review.case");
  const id = useId();
  const [kindId, outcomeId, detailId] = [`${id}-kind`, `${id}-outcome`, `${id}-detail`];
  const neutralReason = useNeutralReason(decision);
  const money = useMoney(decision.country);
  const change = useChange(decision);
  const decidedAt = useDateTime(decision.country)(decision.created_at);
  const [detail, setDetail] = useState<"factors" | "policy" | null>(null);

  const closed = decision.reasons.some((reason) => CLOSED_BY_CUSTOMER.has(reason.code));

  // Onde a recusa precisa dizer os motivos, valem os que mais pesaram. Se quem recusou foi uma pessoa, o
  // motivo é o que ela escreveu, e não os pontos.
  const namesReasons =
    COUNTRIES[decision.country ?? "BR"].namesReasons &&
    decision.outcome === "denied" &&
    !closed &&
    !forAnalyst;
  const byPerson = namesReasons && decision.analyst_reason !== null;
  const principal = (namesReasons && !byPerson && decision.principal_reasons) || [];
  const byRule = byPerson
    ? []
    : decision.reasons.map(({ code, text }) => {
        const neutral = forAnalyst ? neutralReason(code) : null;
        return neutral === null ? { text, lang } : { text: neutral, lang: undefined };
      });

  // O que ninguém decidiu ainda é menor do que uma resposta. Sem a folha, o título é de quem a desenhou.
  const size = bare
    ? "text-[1.5rem] leading-[1.3] tracking-[-0.022em]"
    : decision.outcome === "pending_review"
      ? "text-[1.5rem] leading-[1.3] tracking-[-0.022em] [@container_(min-width:40rem)]:text-4xl"
      : "text-[2rem] leading-[1.15] tracking-[-0.022em] [@container_(min-width:40rem)]:text-5xl";

  const fold = (key: "factors" | "policy", label: string) => (
    <FoldButton
      aria-expanded={detail === key}
      aria-controls={detail === key ? detailId : undefined}
      onClick={() => setDetail(detail === key ? null : key)}
    >
      {label}
    </FoldButton>
  );
  const folds = (
    <div className="flex flex-wrap gap-x-5">
      {decision.factors.length > 0 && !byPerson && fold("factors", t("factors"))}
      {fold("policy", t("about_policy"))}
    </div>
  );

  return (
    <article
      aria-labelledby={`${kindId} ${outcomeId}`}
      className={cn("min-w-0 break-words", bare ? "contents" : "paper hang")}
    >
      <div
        className={cn(
          "min-w-0 [container-type:inline-size]",
          bare ? "[grid-area:dec]" : "pt-[22px] md:pt-[26px]"
        )}
      >
        <div className="flex flex-wrap items-end justify-between gap-x-8">
          <div className="min-w-0 flex-1 basis-[min-content]">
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
              id={outcomeId}
              outcome={decision.outcome}
              closed={closed}
              className={size}
            >
              {closed ? t("closed") : tOutcome(decision.outcome)}
            </OutcomeLabel>
          </div>
          {!bare && decision.requested !== null && (
            <Asked
              value={money(decision.requested)}
              className={cn(
                // `max-width` é para a letra do navegador muito aumentada, em que um milhão não caberia.
                "text-3xl [@container_(max-width:14rem)]:text-xl [@container_(min-width:34rem)]:text-[2rem] [@container_(min-width:34rem)]:leading-[1.15]",
                decision.outcome === "pending_review"
                  ? "[@container_(min-width:34rem)]:text-[1.5rem] [@container_(min-width:34rem)]:leading-[1.3] [@container_(min-width:40rem)]:text-4xl"
                  : "[@container_(min-width:40rem)]:text-5xl"
              )}
            />
          )}
        </div>
        {change && <p className="font-semibold tabular-nums">{change}</p>}
        {decision.origin === "external_agent" && (
          <p className="text-sm text-ink-2">{t("external_agent")}</p>
        )}
        <div className="mt-2.5 [@container_(min-width:34rem)]:mt-4">
          <LimitBar
            limit={decision.limit_after}
            score={decision.score_after}
            ceiling={decision.ceiling}
            reviewLimit={decision.review_limit ?? null}
            requested={decision.requested}
            requestedClassName={bare ? "text-3xl [@container_(max-width:14rem)]:text-xl" : undefined}
            country={decision.country}
          />
        </div>
      </div>

      <div
        className={cn(
          "min-w-0 [container-type:inline-size]",
          bare && "[--label:11rem] [grid-area:body]"
        )}
      >
        {decision.decided_by === "analyst" && (
          <Section title={t("analyst")}>
            {decision.analyst_reason && (
              <p className="whitespace-pre-wrap">{decision.analyst_reason}</p>
            )}
          </Section>
        )}
        {principal.length > 0 ? (
          <Section title={t("why")}>
            {/* role: o Safari deixa de anunciar como lista a que não tem o marcador do navegador. */}
            <ul role="list" className="marks space-y-[3px]">
              {principal.map(({ label }) => (
                <li key={label} lang={lang}>
                  {keepMoneyTogether(label)}
                </li>
              ))}
            </ul>
            {/* O teto explica a conta. Vem depois, e fora da lista: aqui ele não é um motivo. */}
            <p lang={lang} className="mt-1.5 text-ink-2">
              {keepMoneyTogether(byRule.map(({ text }) => text).join(" "))}
            </p>
          </Section>
        ) : (
          byRule.length > 0 && (
            <Section title={t("why")}>
              <ul role="list" className="space-y-1.5">
                {byRule.map((reason) => (
                  <li key={reason.text} lang={reason.lang}>
                    {keepMoneyTogether(reason.text)}
                  </li>
                ))}
              </ul>
            </Section>
          )
        )}
        {decision.counterfactuals.length > 0 && (
          <Section title={forAnalyst ? tDesk("would_change") : t("what_would_change")}>
            <CounterfactualList items={decision.counterfactuals} lang={lang} />
          </Section>
        )}

        <div className="mt-6 md:mt-[26px] [@container_(min-width:40rem)]:pl-[calc(var(--label,8.75rem)+1.5rem)]">
          {props.readOnly ? (
            folds
          ) : (
            <DecisionActions
              decision={decision}
              sessionId={props.sessionId}
              limitToday={props.limitToday}
              hasOpenCase={props.hasOpenCase}
              onChange={props.onChange}
            >
              {folds}
            </DecisionActions>
          )}
          {detail && (
            <div id={detailId} className="max-w-[36em] pt-2">
              {detail === "factors" ? (
                <FactorList factors={decision.factors} lang={lang} />
              ) : (
                <p>{t("about_policy_text")}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {children}

      {/* `hang` outra vez: a linha tracejada vai de ponta a ponta da folha, e o texto fica na margem dela. */}
      <footer
        className={cn(
          "hang mt-6 border-t-[1.5px] border-dashed border-control pb-4 pt-3.5 text-sm text-ink-2 md:pb-[18px]",
          bare && "[grid-area:auth]"
        )}
      >
        <div className="[container-type:inline-size]">
          <div className="grid grid-cols-1 gap-x-6 gap-y-0.5 [@container_(min-width:40rem)]:grid-cols-[minmax(0,1fr)_auto]">
            {foot}
            {/* Ao lado da primeira linha, seja ela a de quem decidiu ou, sem os bastidores, a da política. */}
            <div className="[@container_(min-width:40rem)]:col-start-2 [@container_(min-width:40rem)]:row-start-1">
              <CopyProtocol protocol={decision.protocol} />
            </div>
            {decision.policy_version && decision.rule_id && (
              <p className="[@container_(min-width:40rem)]:col-start-1">
                <Unbroken>
                  {t("policy", { version: decision.policy_version, rule: decision.rule_id })}
                </Unbroken>
              </p>
            )}
            {namesReasons && <p className="col-span-full">{t("demo_notice")}</p>}
          </div>
        </div>
      </footer>
    </article>
  );
}
