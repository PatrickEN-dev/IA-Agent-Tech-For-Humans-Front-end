"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useMoney } from "@/lib/country/CountryProvider";
import { cn } from "@/lib/utils";
import type { Country } from "@/types/api";

interface Amounts {
  /** O limite de hoje. */
  limit: number | null;
  /** Até onde o banco aprova sozinho. */
  ceiling: number | null;
  /** Até onde uma pessoa analisa. Só o back-end sabe a regra; sem o dado, a faixa não aparece. */
  reviewLimit?: number | null;
  requested: number | null;
  /** O banco disse não a este valor: a marca fica vermelha. */
  denied?: boolean;
}

/** Folga no fim da barra, para a marca do maior valor não encostar na borda. */
const HEADROOM = 1.06;

/*
  Com as cores do sistema (o alto contraste do Windows) o navegador apaga os fundos, e a barra é feita só deles. Cada
  parte diz então a cor que tem nesse modo.
*/
const PART = "absolute inset-y-0 left-0 rounded-full transition-[left,width] duration-[160ms]";
const TRACK = "bg-track forced-color-adjust-none forced-colors:bg-[color:Canvas] forced-colors:outline forced-colors:outline-1";
const BAND = "bg-band forced-colors:bg-[color:GrayText]";
const LIMIT = "bg-ink forced-colors:bg-[color:CanvasText]";
const HATCH =
  "bg-[repeating-linear-gradient(115deg,rgb(var(--band))_0_2px,transparent_2px_5px)] forced-colors:bg-[repeating-linear-gradient(115deg,GrayText_0_2px,transparent_2px_5px)]";
const markColor = (denied?: boolean) =>
  cn(denied ? "bg-fail" : "bg-pen", "forced-colors:bg-[color:Highlight]");

interface LimitDrawingProps extends Amounts {
  /** O fundo em volta, que é a cor da folga ao redor da marca. */
  on?: "page" | "bubble";
  /** O balão acabou de chegar: a barra se enche, e a marca desliza até o lugar. */
  animate?: boolean;
  className?: string;
}

/**
 * Só o desenho: o pedido na mesma régua que o limite e o teto.
 *
 * O trecho escuro é o limite, e a faixa em volta dele vai até o teto. Listrado é o que uma pessoa ainda pode
 * aprovar. Quem usa escreve os valores perto: o desenho não carrega nenhuma informação sozinho, por isso fica fora
 * da leitura de tela.
 */
export function LimitDrawing({
  limit,
  ceiling,
  reviewLimit = null,
  requested,
  denied,
  on = "page",
  animate,
  className,
}: LimitDrawingProps) {
  const review = ceiling !== null && reviewLimit !== null && reviewLimit > ceiling ? reviewLimit : null;
  const top = Math.max(limit ?? 0, ceiling ?? 0, review ?? 0, requested ?? 0) * HEADROOM;
  if (!(top > 0)) return null;
  const at = (value: number) => `${(100 * value) / top}%`;
  // Um valor pequeno ao lado de um grande continua sendo um ponto, e não some.
  const part = (color: string) => cn(PART, "min-w-2", color, animate && "animate-fill");

  return (
    <div className={cn("relative h-2 rounded-full", TRACK, className)} aria-hidden="true">
      {review !== null && <span className={part(HATCH)} style={{ width: at(review) }} />}
      {ceiling !== null && ceiling > 0 && (
        <span className={part(BAND)} style={{ width: at(ceiling) }} />
      )}
      {limit !== null && limit > 0 && <span className={part(LIMIT)} style={{ width: at(limit) }} />}
      {requested !== null && (
        <span
          className={cn(
            "absolute -bottom-1.5 -top-1.5 w-1 -translate-x-1/2 rounded-full ring-[3px] transition-[left] duration-[160ms]",
            on === "bubble" ? "ring-bubble" : "ring-page",
            "forced-colors:ring-[color:Canvas]",
            markColor(denied),
            animate && "animate-slide"
          )}
          style={{ left: at(requested) }}
        />
      )}
    </div>
  );
}

interface ValueProps {
  /** O pedaço da barra a que o valor se refere. */
  swatch: string;
  label: string;
  value: string;
  className?: string;
}

function Value({ swatch, label, value, className }: ValueProps) {
  return (
    // Sem lugar para os dois, com a letra muito aumentada, o valor desce inteiro para a linha de baixo.
    <div className="flex flex-wrap items-center gap-x-2.5 py-1 text-md">
      <span className="grid w-4 shrink-0 place-items-center" aria-hidden="true">
        <span className={cn("forced-color-adjust-none rounded-full", swatch)} />
      </span>
      <dt className="min-w-0 flex-1 basis-20 text-balance break-words text-ink-2">{label}</dt>
      <dd className={cn("ml-auto max-w-full font-semibold tabular-nums", className)}>{value}</dd>
    </div>
  );
}

interface LimitBarProps extends Amounts {
  limit: number;
  ceiling: number;
  score: number;
  /** De que país são os valores. Sem ele, o do que está na tela. */
  country?: Country;
  className?: string;
  /** O tamanho do valor pedido na legenda. */
  requestedClassName?: string;
}

/** O desenho com a legenda, que é também a tabela dos valores. */
export function LimitBar({ score, country, className, requestedClassName, ...amounts }: LimitBarProps) {
  const t = useTranslations("credit.bar");
  const money = useMoney(country);
  const { limit, ceiling, reviewLimit = null, requested, denied } = amounts;
  const flat = "h-2 w-4";

  return (
    <div className={className}>
      <LimitDrawing {...amounts} className="my-2.5" />
      <dl>
        {requested !== null && (
          <Value
            swatch={cn("h-4 w-1", markColor(denied))}
            label={t("requested")}
            value={money(requested)}
            className={requestedClassName}
          />
        )}
        <Value swatch={cn(flat, LIMIT)} label={t("limit")} value={money(limit)} />
        <Value swatch={cn(flat, BAND)} label={t("ceiling", { score })} value={money(ceiling)} />
        {reviewLimit !== null && reviewLimit > ceiling && (
          <Value
            swatch={cn(flat, "bg-track", HATCH)}
            label={t("review")}
            value={money(reviewLimit)}
          />
        )}
      </dl>
    </div>
  );
}

/** Um nome e um valor nas pontas de uma linha, dentro de um balão. */
export function BubbleRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex flex-wrap justify-between gap-x-4 text-md text-ink-2">
      {label} <span className="font-semibold tabular-nums text-ink">{children}</span>
    </p>
  );
}
