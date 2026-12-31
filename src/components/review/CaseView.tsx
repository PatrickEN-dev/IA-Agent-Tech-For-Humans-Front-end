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
    <section className="mt-8 min-w-0 [grid-area:file]">
      <h3 className="text-xl font-bold">{t("dossier")}</h3>
      <p className="text-pretty text-sm text-ink-2">{t("dossier_note")}</p>
      <dl className="mt-2.5 gap-x-12 border-t-2 border-ink pt-2 wide:columns-2">
        {dossier.map((row, index) => {
          // O que o cliente escreveu não cabe ao lado do nome: desce e vira parágrafo.
          const isText = row.value.length > PARAGRAPH_LENGTH;
          return (
            <div
              key={index}
              className={cn("break-inside-avoid py-[5px]", !isText && "flex justify-between gap-x-6")}
            >
              <dt className={cn("text-ink-2", !isText && "max-w-[62%] shrink-0 break-words")}>
                {row.label}
              </dt>
              <dd
                className={cn(
                  "min-w-0 tabular-nums [overflow-wrap:anywhere]",
                  !isText && "text-right font-semibold"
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
    // margem negativa é a altura dele, para esse lugar não abrir um vão antes da decisão.
    // Com o foco do teclado nele, continua à vista: escondido, o foco cairia no começo da página.
    <div
      className={cn(
        "hang sticky bottom-0 -mt-[4.25rem] bg-page py-3 wide:hidden short:-mt-14 short:py-1.5",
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

/** Um pedido por inteiro, na via que fica com o banco: os números e, ao lado, a decisão de quem analisa. */
export function CaseView({ item, onDecide }: CaseViewProps) {
  const t = useTranslations("review");
  const money = useMoney(item.country);
  const titleId = useId();
  const decisionRef = useRef<HTMLElement>(null);
  const isOpen = statusOf(item) === "open";

  return (
    // A folha sai da margem em `px`, como ela: em `rem`, com a letra grande, sairia da tela. Quem diz se cabem
    // duas colunas é a largura da folha contada em letras: com elas em 200% a decisão desce para o fim.
    <div className="-mx-gutter [container-type:inline-size] md:mx-[-32px] min-[1100px]:ml-0">
      <section
        aria-labelledby={titleId}
        // scroll-mb: o que recebe o foco pelo teclado não pode parar atrás do atalho.
        className="paper paper-copy column pt-[22px] [--column-left:20px] md:pt-[26px] md:[--column-left:32px] wide:grid wide:grid-cols-[minmax(0,1fr)_min(18.5rem,41%)] wide:items-start wide:gap-x-12 wide:[grid-template-areas:'title_title'_'dec_mine'_'body_body'_'file_file'_'auth_auth'] [&_:is(a,button):not(.sticky_*)]:scroll-mb-24"
      >
        <div className="mb-3.5 gap-x-6 [grid-area:title] wide:mb-[18px] wide:flex wide:flex-wrap wide:items-baseline wide:justify-between">
          <h2
            id={titleId}
            className="min-w-0 text-3xl font-bold leading-[1.2] tracking-[-0.018em] [overflow-wrap:anywhere] [word-spacing:0] wide:text-4xl wide:leading-[1.2]"
          >
            {item.customer_name || t("unnamed")}
          </h2>
          <p className="text-sm text-ink-2">{t("case.card_note")}</p>
          {isOpen && item.requested === null && (
            <p className="mt-2 basis-full">
              {t("case.asks_unknown", { limit: money(item.limit_before) })}
            </p>
          )}
        </div>
        {/* As partes do cartão são áreas desta grade. Em uma coluna só, ficam na ordem em que estão aqui. */}
        <DecisionCard decision={item} readOnly forAnalyst bare>
          <Dossier dossier={item.dossier} />
          {isOpen && <DecisionShortcut decision={decisionRef} />}
          <section
            ref={decisionRef}
            tabIndex={-1}
            aria-label={t("decision.title")}
            className="hang -mb-6 mt-7 min-w-0 bg-quiet pb-[22px] pt-[18px] [grid-area:mine] focus-visible:outline-offset-[-3px] wide:m-0 wide:bg-transparent wide:p-0 wide:focus-visible:outline-offset-8"
          >
            {isOpen ? <DecisionForm item={item} onDecide={onDecide} /> : <CaseResult item={item} />}
          </section>
        </DecisionCard>
      </section>
    </div>
  );
}
