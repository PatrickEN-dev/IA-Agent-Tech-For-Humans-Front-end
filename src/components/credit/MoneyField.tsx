"use client";

import { useId, useState, type FocusEvent } from "react";
import { flushSync } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { parseReais, type Scale } from "@/lib/credit/amount";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

interface MoneyFieldProps {
  label: string;
  value: number | null;
  scale: Scale;
  /** `null` se o campo ficou vazio. O que não é um valor não chega aqui: vale o último que era. */
  onChange: (value: number | null) => void;
}

const THUMB_PX = 20;

/** O cursor da régua, igual nos dois motores. O nativo fica marrom no tema escuro do Chrome. */
const RANGE = cn(
  "absolute inset-0 h-full w-full cursor-pointer appearance-none rounded bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink",
  "[&::-webkit-slider-thumb]:forced-fill [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-navy-ink",
  "[&::-moz-range-thumb]:forced-fill [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-navy-ink"
);

/** O mesmo valor em dois controles: o campo, para quem sabe o número, e a régua, para explorar. */
export function MoneyField({ label, value, scale, onChange }: MoneyFieldProps) {
  const t = useTranslations("credit.simulator");
  const locale = useLocale();
  const inputId = useId();
  const errorId = useId();
  // O texto como foi digitado, só enquanto o campo está em uso. Formatar a cada tecla moveria o
  // cursor e mudaria o que o cliente está escrevendo.
  const [draft, setDraft] = useState<string | null>(null);
  const written = (useGrouping: boolean) =>
    value?.toLocaleString(locale, { maximumFractionDigits: 2, useGrouping }) ?? "";
  const position = Math.min(value ?? 0, scale.max);
  const share = (position - scale.min) / (scale.max - scale.min);
  const isAmount = (text: string) => text.trim() === "" || parseReais(text) !== null;
  const invalid = draft !== null && !isAmount(draft);

  // Sem os pontos de milhar para editar: apagar um dígito de "15.000" deixaria "15.00", que é 15.
  const edit = ({ currentTarget }: FocusEvent<HTMLInputElement>) => {
    if (invalid) return;
    flushSync(() => setDraft(written(false)));
    currentTarget.select();
  };

  return (
    <div className="-mb-1.5">
      {/* Com a letra do navegador em 200% o campo desce para a linha de baixo, em vez de sair da tela. */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <label htmlFor={inputId} className="min-w-0 flex-1 basis-24 font-medium text-ink">
          {label}
        </label>
        <div
          className={cn(
            "flex h-11 w-44 max-w-full shrink-0 items-center gap-1.5 rounded border bg-surface px-3 focus-within:ring-2 focus-within:ring-navy-ink",
            invalid ? "border-danger" : "border-line-control"
          )}
        >
          <span className="text-ink-muted" aria-hidden="true">
            {t("currency")}
          </span>
          <input
            id={inputId}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft ?? written(true)}
            onFocus={edit}
            onChange={({ target }) => {
              setDraft(target.value);
              if (isAmount(target.value)) onChange(parseReais(target.value));
            }}
            onBlur={() => {
              if (!invalid) setDraft(null);
            }}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
            // 16 px: abaixo disso o Safari do iPhone dá zoom na página ao focar o campo.
            className="w-full min-w-0 bg-transparent text-right text-base font-semibold tabular-nums text-ink focus:outline-none"
          />
        </div>
      </div>
      {invalid && (
        <p id={errorId} className="mt-1 text-right text-xs text-danger">
          {t("not_a_number")}
        </p>
      )}
      <div className="relative flex h-11 items-center">
        <span
          className="h-1 w-full rounded-full bg-line-strong forced-colors:border-t"
          aria-hidden="true"
        />
        <span
          className="forced-fill absolute left-0 h-1 rounded-full bg-navy-ink"
          // O cursor anda dentro da régua, e não até a borda: o trecho cheio acompanha o centro dele.
          style={{ width: `calc(${THUMB_PX / 2}px + ${share} * (100% - ${THUMB_PX}px))` }}
          aria-hidden="true"
        />
        <input
          type="range"
          min={scale.min}
          max={scale.max}
          step={scale.step}
          value={position}
          onChange={(event) => {
            setDraft(null);
            onChange(Number(event.target.value));
          }}
          aria-label={label}
          aria-valuetext={formatMoney(value ?? 0, locale)}
          className={RANGE}
        />
      </div>
    </div>
  );
}
