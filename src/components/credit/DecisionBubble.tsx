"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Bubble, Stamp } from "@/components/ui/Bubble";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { useMoney } from "@/lib/country/CountryProvider";
import { closingReason, isDenied, principalReasons } from "@/lib/credit/decision";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Decision, Locale } from "@/types/api";
import { DecisionSheet, type CustomerActions } from "./DecisionSheet";
import { BubbleRow, LimitDrawing } from "./LimitBar";
import { OutcomeLabel } from "./OutcomeLabel";
import { useDecisionText } from "./useDecisionText";

interface DecisionBubbleProps {
  decision: Decision;
  /** Idioma das frases do back-end, quando não é o da tela. */
  lang?: Locale;
  /** `null` quando ninguém está identificado: a folha fica só para leitura. */
  customer: CustomerActions | null;
  /** Este pedido ainda espera uma pessoa, que nesta demonstração pode ser o visitante. */
  openCase: boolean;
  /** Na folha, em "Como foi decidido". */
  foot?: ReactNode;
  time?: Date | null;
  first?: boolean;
  animate?: boolean;
}

/** Uma decisão de crédito na conversa: o resultado, o valor e um botão. O resto está na folha que ele abre. */
export function DecisionBubble({
  decision,
  lang,
  customer,
  openCase,
  foot,
  time,
  first,
  animate,
}: DecisionBubbleProps) {
  const t = useTranslations("credit.decision");
  const tKind = useTranslations("credit.kind");
  const tReview = useTranslations("credit.review");
  const kindId = useId();
  const resultId = useId();
  const money = useMoney(decision.country);
  const { result, change } = useDecisionText(decision);
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const waitingRef = useRef<HTMLParagraphElement>(null);

  const { kind, outcome, requested, limit_after: limit, ceiling } = decision;
  const isInterview = kind === "interview";
  const isApproved = !isInterview && outcome === "approved";
  const closing = closingReason(decision);
  const denied = isDenied(decision);
  const waiting = outcome === "pending_review" && openCase;
  const [principal] = principalReasons(decision);

  const amount = isApproved ? limit : requested;
  const figure = isInterview ? decision.score_after : amount !== null && money(amount);

  // O botão que abriu a folha sai do balão quando o pedido de revisão é aceito, e o foco cairia no começo da página.
  const justAsked = asked && waiting;
  useEffect(() => {
    if (!justAsked) return;
    waitingRef.current?.focus({ preventScroll: true });
    waitingRef.current?.scrollIntoView({ block: "nearest" });
  }, [justAsked]);

  return (
    <>
      <Bubble
        card
        first={first}
        role="article"
        aria-labelledby={`${kindId} ${resultId}`}
        className={cn(animate && "animate-grow")}
      >
        <span id={kindId} className="sr-only">
          {tKind(kind)}
        </span>
        <OutcomeLabel as="h2" id={resultId} outcome={outcome} closed={Boolean(closing)}>
          {result}
        </OutcomeLabel>
        {decision.origin === "external_agent" && (
          <p className="text-md text-ink-2">{t("external_agent")}</p>
        )}
        {figure !== false && (
          <p className="mt-0.5 text-[length:min(1.75rem,10cqw)] font-semibold leading-tight tabular-nums">{figure}</p>
        )}
        <LimitDrawing
          on="bubble"
          limit={limit}
          ceiling={ceiling}
          // Aprovado, o valor já é o limite: a marca ficaria em cima do fim dele.
          requested={isApproved ? null : requested}
          denied={denied}
          animate={animate}
          className="mb-2.5 mt-4"
        />

        {isApproved ? (
          <p className="text-md">{t("limit_now", { limit: money(limit) })}</p>
        ) : outcome === "already_covered" || limit > ceiling ? (
          // Acima do teto só uma pessoa aprova, e aí o teto explicaria menos do que o limite.
          <BubbleRow label={t("your_limit")}>{money(limit)}</BubbleRow>
        ) : (
          <BubbleRow label={t("your_ceiling")}>{money(ceiling)}</BubbleRow>
        )}
        {isInterview && outcome === "scored" && (
          <p className="mt-2 text-md">{change ?? t("score_same")}</p>
        )}
        {closing && (
          <p lang={lang} className="mt-2 text-md">
            {keepMoneyTogether(closing)}
          </p>
        )}
        {principal && (
          <p className="mt-2 text-md">
            {t("main_reason")} <span lang={lang}>{principal.label}</span>
          </p>
        )}
        {decision.analyst_reason && (
          <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-md">{decision.analyst_reason}</p>
        )}
        {waiting && (
          <p ref={waitingRef} tabIndex={-1} className="mt-2 scroll-m-16 text-md focus:outline-none">
            {tReview("sent")}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {waiting && (
            <Link
              href="/review"
              className={cn(buttonVariants({ variant: "secondary" }), "min-h-10 px-4")}
            >
              {t("decide")}
            </Link>
          )}
          <Button
            variant="secondary"
            className="min-h-10 px-4"
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
          >
            {t(denied ? "see_why" : "see_details")}
          </Button>
        </div>
        <Stamp time={time} ownLine />
      </Bubble>

      {open && (
        <DecisionSheet
          decision={decision}
          lang={lang}
          customer={customer}
          foot={foot}
          onAsked={() => {
            setOpen(false);
            setAsked(true);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
