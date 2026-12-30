"use client";

import { useId, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatMoney } from "@/lib/format";

interface LimitBarProps {
  limit: number;
  score: number;
  ceiling: number;
  /** Até onde uma pessoa analisa. Só o back-end sabe a regra; sem o dado, a faixa não aparece. */
  reviewLimit: number | null;
  requested: number | null;
}

/** Folga no fim da barra, para a marca do maior valor não encostar na borda. */
const HEADROOM = 1.04;

function Swatch({ children }: { children: ReactNode }) {
  return (
    <svg width="14" height="14" className="shrink-0 self-center" aria-hidden="true">
      {children}
    </svg>
  );
}

function Row({ swatch, label, value }: { swatch: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2 py-1.5">
      <Swatch>{swatch}</Swatch>
      <dt className="min-w-0 flex-1 text-ink-muted">{label}</dt>
      <dd className="font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

/**
 * O pedido na mesma régua que o limite e o teto.
 *
 * As faixas de fundo dizem quem decide (a regra, uma pessoa, ninguém), a barra fina é o limite e
 * o traço é o pedido. Cada marca tem uma forma própria, e a legenda abaixo é a tabela dos valores:
 * o desenho não carrega nenhuma informação sozinho, por isso fica fora da leitura de tela.
 */
export function LimitBar({ limit, score, ceiling, reviewLimit, requested }: LimitBarProps) {
  const t = useTranslations("credit.bar");
  const locale = useLocale();
  const hatch = useId();

  const review = reviewLimit !== null && reviewLimit > ceiling ? reviewLimit : null;
  const top = Math.max(limit, ceiling, review ?? 0, requested ?? 0) * HEADROOM;
  if (!(top > 0)) return null;
  const at = (value: number) => `${(100 * value) / top}%`;

  const hatchFill = `url(#${hatch})`;
  const requestMark = "fill-ink stroke-surface";

  return (
    <div className="text-sm">
      <svg width="100%" height="32" className="block overflow-visible" aria-hidden="true">
        <defs>
          <pattern
            id={hatch}
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="1.5" height="5" className="fill-navy-ink/60" />
          </pattern>
        </defs>
        <rect y="6" width="100%" height="20" className="fill-surface-muted" />
        <rect y="6" width={at(ceiling)} height="20" className="fill-navy-ink/20" />
        {review !== null && (
          <rect x={at(ceiling)} y="6" width={at(review - ceiling)} height="20" fill={hatchFill} />
        )}
        <rect
          x="0.5"
          y="6.5"
          width="100%"
          height="19"
          className="fill-none stroke-line-strong [width:calc(100%-1px)]"
        />
        {/* A linha do teto continua visível quando o limite de hoje já passa dele. */}
        <rect x={at(ceiling)} y="6" width="1" height="20" className="fill-navy-ink" />
        <rect y="12" width={at(limit)} height="8" className="fill-navy-ink" />
        {requested !== null && (
          <rect
            x={at(requested)}
            y="1"
            width="4"
            height="30"
            strokeWidth="1"
            className={requestMark}
          />
        )}
      </svg>

      <dl className="mt-2 divide-y divide-line">
        {requested !== null && (
          <Row
            swatch={<rect x="5" width="4" height="14" className={requestMark} />}
            label={t("requested")}
            value={formatMoney(requested, locale)}
          />
        )}
        <Row
          swatch={<rect y="3" width="14" height="8" className="fill-navy-ink" />}
          label={t("limit")}
          value={formatMoney(limit, locale)}
        />
        <Row
          swatch={
            <>
              <rect width="14" height="14" className="fill-navy-ink/20" />
              <rect x="13" width="1" height="14" className="fill-navy-ink" />
            </>
          }
          label={t("ceiling", { score })}
          value={formatMoney(ceiling, locale)}
        />
        {review !== null && (
          <Row
            swatch={<rect width="14" height="14" fill={hatchFill} />}
            label={t("review")}
            value={formatMoney(review, locale)}
          />
        )}
      </dl>
    </div>
  );
}
