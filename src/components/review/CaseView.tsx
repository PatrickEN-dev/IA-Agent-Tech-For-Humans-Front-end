"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { DecisionCard } from "@/components/credit/DecisionCard";
import { Button } from "@/components/ui/Button";
import type { DecideResult } from "@/hooks/useReviewCases";
import { useMoney } from "@/lib/country/CountryProvider";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReviewCase, ReviewCaseRequest } from "@/types/api";
import { CaseResult } from "./CaseResult";
import { statusOf } from "./caseStatus";
import { DecisionForm } from "./DecisionForm";

/** A partir daqui um valor do dossiê é um texto para ler, e não um dado para destacar. */
const PARAGRAPH_LENGTH = 80;

function Dossier({ dossier }: Pick<ReviewCase, "dossier">) {
  const t = useTranslations("review.case");
  if (dossier.length === 0) return null;
  return (
    <section className="paper p-5">
      <h3 className="text-xl font-semibold">{t("dossier")}</h3>
      <p className="mt-0.5 text-sm text-ink-2">{t("dossier_note")}</p>
      <dl className="mt-2 divide-y divide-line">
        {dossier.map((row, index) => {
          // O que o cliente escreveu não cabe ao lado do nome: desce e vira parágrafo.
          const isText = row.value.length > PARAGRAPH_LENGTH;
          return (
            <div key={index} className={cn("py-2", !isText && "flex flex-wrap justify-between gap-x-6")}>
              <dt className={cn("text-ink-2", !isText && "min-w-0 flex-1 basis-20 break-words")}>
                {row.label}
              </dt>
              <dd
                className={cn(
                  "min-w-0 tabular-nums [overflow-wrap:anywhere]",
                  !isText && "ml-auto max-w-full text-right font-semibold"
                )}
              >
                {keepMoneyTogether(row.value)}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/**
 * Em tela estreita a decisão vem depois do caso inteiro. Até ela aparecer, o que espera pelo analista
 * fica no pé da tela, a um toque.
 */
function DecisionShortcut({ decision }: { decision: RefObject<HTMLElement | null> }) {
  const t = useTranslations("review.decision");
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      setIsInView(entries.at(-1)!.isIntersecting);
    });
    observer.observe(decision.current!);
    return () => observer.disconnect();
  }, [decision]);

  return (
    // `invisible`, e não ausente: sem o lugar dele, a página pulava no instante em que se chega à decisão. A
    // margem negativa é a altura dele mais o vão entre os blocos, para esse lugar não abrir outro vão.
    // Com o foco do teclado nele, continua à vista: escondido, o foco cairia no começo da página.
    <div
      className={cn(
        "sticky bottom-0 -mt-[5rem] bg-page py-3 wide:hidden short:-mt-[4.25rem] short:py-1.5",
        isInView && "invisible focus-within:visible"
      )}
    >
      <Button
        onClick={() => {
          decision.current?.scrollIntoView();
          decision.current?.focus({ preventScroll: true });
        }}
        className="w-full sm:w-auto"
      >
        {t("go")}
      </Button>
    </div>
  );
}

interface CaseViewProps {
  item: ReviewCase;
  onDecide: (request: ReviewCaseRequest) => Promise<DecideResult>;
}

/** Um pedido por inteiro: os números, o que o banco sabe do cliente e, ao lado, a decisão de quem analisa. */
export function CaseView({ item, onDecide }: CaseViewProps) {
  const t = useTranslations("review");
  const money = useMoney(item.country);
  const titleId = useId();
  const decisionRef = useRef<HTMLElement>(null);
  const isOpen = statusOf(item) === "open";

  return (
    // Quem diz se cabem duas colunas é a largura do pedido contada em letras: com elas em 200% a decisão desce para
    // o fim.
    <div className="min-w-0 [container-type:inline-size]">
      <section
        aria-labelledby={titleId}
        // scroll-mb: o que recebe o foco pelo teclado não pode parar atrás do atalho.
        className="flex flex-col gap-3 wide:grid wide:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] wide:items-start [&_:is(a,button):not(.sticky_*)]:scroll-mb-24"
      >
        <div className="flex min-w-0 flex-col gap-3">
          <div className="pb-1">
            <h2 id={titleId} className="text-3xl font-semibold [overflow-wrap:anywhere]">
              {item.customer_name || t("unnamed")}
            </h2>
            {isOpen && item.requested === null && (
              <p className="mt-1">{t("case.asks_unknown", { limit: money(item.limit_before) })}</p>
            )}
          </div>
          <div className="paper p-5">
            <DecisionCard decision={item} readOnly forAnalyst bare />
          </div>
          <Dossier dossier={item.dossier} />
          {isOpen && <DecisionShortcut decision={decisionRef} />}
        </div>
        <section
          ref={decisionRef}
          tabIndex={-1}
          aria-label={t("decision.title")}
          className="paper min-w-0 scroll-mt-4 p-5 wide:sticky wide:top-4 short:wide:static"
        >
          {isOpen ? <DecisionForm item={item} onDecide={onDecide} /> : <CaseResult item={item} />}
        </section>
      </section>
    </div>
  );
}
