"use client";

import { useId, type ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { useMoney } from "@/lib/country/CountryProvider";
import { cn } from "@/lib/utils";
import type { Country } from "@/types/api";

interface Amounts {
  limit: number;
  ceiling: number;
  /** Até onde uma pessoa analisa. Só o back-end sabe a regra; sem o dado, a faixa não aparece. */
  reviewLimit: number | null;
  requested: number | null;
}

/** Folga no fim da barra, para a marca do maior valor não encostar na borda. */
const HEADROOM = 1.05;

/** Entre o que a regra aprova e o resto. É um corte, e não uma cor: vale para quem não distingue os cinzas. */
const GAP = 8;

/*
  As cores são as da folha em que a barra está. Com as cores do sistema o navegador troca a do texto, que é a
  do limite, e não a dos outros preenchimentos: eles precisam dizer a deles. Um `svg` com cor de texto própria
  também escapa da troca: quem diz a cor é o bloco, em volta.
*/
const BAND = "fill-band forced-colors:fill-[GrayText]";
const PEN = "fill-pen forced-colors:fill-[Highlight]";
const REST = "fill-none stroke-control forced-colors:stroke-[color:CanvasText]";
const HALO = "stroke-page forced-colors:stroke-[color:Canvas]";

function Hatch({ id }: { id: string }) {
  return (
    <defs>
      {/* A mesma inclinação do pé do símbolo. */}
      <pattern
        id={id}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-18.7)"
      >
        <rect width="2.4" height="6" className="fill-current" />
      </pattern>
    </defs>
  );
}

/** O pedaço da barra a que um valor se refere, para pôr ao lado do nome dele. */
export function LimitSwatch({ of }: { of: "requested" | "limit" | "ceiling" | "review" }) {
  const hatch = useId();
  return (
    <svg width="18" height="18" className="shrink-0" aria-hidden="true">
      {of === "requested" && <rect x="6.5" width="5" height="18" className={PEN} />}
      {of === "limit" && <rect y="5" width="18" height="8" className="fill-current" />}
      {of === "ceiling" && <rect y="1" width="18" height="16" className={BAND} />}
      {of === "review" && (
        <>
          <Hatch id={hatch} />
          <rect y="1" width="18" height="16" fill={`url(#${hatch})`} />
        </>
      )}
    </svg>
  );
}

/**
 * Só o desenho: o pedido na mesma régua que o limite e o teto.
 *
 * A faixa cinza vai até o teto, e o traço preto dentro dela é o limite. Hachurado é o que uma pessoa ainda
 * pode aprovar, e vazio o que ninguém aprova. A marca azul é o pedido. Quem usa escreve os valores perto: o
 * desenho não carrega nenhuma informação sozinho, por isso fica fora da leitura de tela.
 */
export function LimitDrawing({
  limit,
  ceiling,
  reviewLimit,
  requested,
  className,
}: Amounts & { className?: string }) {
  const hatch = useId();
  const review = reviewLimit !== null && reviewLimit > ceiling ? reviewLimit : null;
  const top = Math.max(limit, ceiling, review ?? 0, requested ?? 0) * HEADROOM;
  if (!(top > 0)) return null;
  const at = (value: number) => `${(100 * value) / top}%`;
  const end = review ?? ceiling;
  const restStart = review === null ? GAP : 1;

  return (
    <div className={cn("text-ink", className)}>
      <svg width="100%" height="36" className="block overflow-visible" aria-hidden="true">
        <rect y="7" width={at(ceiling)} height="22" className={BAND} />
        {review !== null && (
          <svg x={at(ceiling)} y="7" width={at(review - ceiling)} height="22">
            <Hatch id={hatch} />
            <rect x={GAP} width="100%" height="22" fill={`url(#${hatch})`} />
          </svg>
        )}
        <svg x={at(end)} y="7" width={at(top - end)} height="22">
          <rect
            x={restStart}
            y="0.75"
            height="20.5"
            strokeWidth="1.5"
            className={REST}
            style={{ width: `calc(100% - ${restStart + 0.75}px)` }}
          />
        </svg>
        <rect y="13" width={at(limit)} height="10" className="fill-current" />
        {requested !== null && (
          <rect
            x={at(requested)}
            width="7"
            height="36"
            strokeWidth="2"
            transform="translate(-3.5)"
            className={cn(PEN, HALO)}
          />
        )}
      </svg>
    </div>
  );
}

interface ValueProps {
  of: ComponentProps<typeof LimitSwatch>["of"];
  label: string;
  value: string;
  className?: string;
}

function Value({ of, label, value, className }: ValueProps) {
  return (
    // Sem lugar para os dois, com a letra muito aumentada, o valor desce inteiro para a linha de baixo.
    <div className="flex flex-wrap items-center gap-x-2.5 py-1">
      <LimitSwatch of={of} />
      <dt className="min-w-0 flex-1 basis-20 text-balance break-words">{label}</dt>
      <dd className={cn("ml-auto max-w-full font-semibold tabular-nums", className)}>{value}</dd>
    </div>
  );
}

interface LimitBarProps extends Amounts {
  score: number;
  /** De que país são os valores. Sem ele, o do que está na tela. */
  country?: Country;
  /** O tamanho do valor pedido na legenda. Sem ele a linha não aparece: o valor já está no título. */
  requestedClassName?: string;
}

/** O desenho com a legenda, que é também a tabela dos valores. */
export function LimitBar({ score, country, requestedClassName, ...amounts }: LimitBarProps) {
  const t = useTranslations("credit.bar");
  const money = useMoney(country);
  const { limit, ceiling, reviewLimit, requested } = amounts;

  return (
    <>
      <LimitDrawing {...amounts} />
      <dl className="mt-2.5">
        {requested !== null && requestedClassName && (
          <Value
            of="requested"
            label={t("requested")}
            value={money(requested)}
            className={cn("font-bold text-pen", requestedClassName)}
          />
        )}
        <Value of="limit" label={t("limit")} value={money(limit)} />
        <Value of="ceiling" label={t("ceiling", { score })} value={money(ceiling)} />
        {reviewLimit !== null && reviewLimit > ceiling && (
          <Value of="review" label={t("review")} value={money(reviewLimit)} />
        )}
      </dl>
    </>
  );
}
