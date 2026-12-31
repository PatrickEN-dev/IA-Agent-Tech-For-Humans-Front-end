"use client";

import { useId, useState, type FocusEvent } from "react";
import { flushSync } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { useCountry, useMoney } from "@/lib/country/CountryProvider";
import { parseAmount, type Scale } from "@/lib/credit/amount";
import { cn } from "@/lib/utils";

interface MoneyFieldProps {
  label: string;
  value: number | null;
  scale: Scale;
  /** `null` se o campo ficou vazio. O que não é um valor não chega aqui: vale o último que era. */
  onChange: (value: number | null) => void;
}

const THUMB_PX = 24;

/** O cursor da régua, igual nos dois motores, com uma folga em volta. */
const RANGE = cn(
  "absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full bg-transparent focus-visible:outline-offset-0",
  "[&::-webkit-slider-thumb]:forced-fill [&::-webkit-slider-thumb]:h-[24px] [&::-webkit-slider-thumb]:w-[24px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-0 [&::-webkit-slider-thumb]:bg-pen [&::-webkit-slider-thumb]:outline [&::-webkit-slider-thumb]:outline-2 [&::-webkit-slider-thumb]:outline-page",
  "[&::-moz-range-thumb]:forced-fill [&::-moz-range-thumb]:h-[24px] [&::-moz-range-thumb]:w-[24px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-pen [&::-moz-range-thumb]:outline [&::-moz-range-thumb]:outline-2 [&::-moz-range-thumb]:outline-page"
);

/** O mesmo valor em dois controles: o campo, para quem sabe o número, e a régua, para explorar. */
export function MoneyField({ label, value, scale, onChange }: MoneyFieldProps) {
  const t = useTranslations("credit.simulator");
  const locale = useLocale();
  const country = useCountry();
  const money = useMoney();
  const inputId = useId();
  const errorId = useId();
  // O texto como foi digitado, só enquanto o campo está em uso. Formatar a cada tecla moveria o
  // cursor e mudaria o que o cliente está escrevendo.
  const [draft, setDraft] = useState<string | null>(null);
  const written = (useGrouping: boolean) =>
    value?.toLocaleString(locale, { maximumFractionDigits: 2, useGrouping }) ?? "";
  const position = Math.min(value ?? 0, scale.max);
  const share = (position - scale.min) / (scale.max - scale.min);
  const parse = (text: string) => parseAmount(text, country);
  const isAmount = (text: string) => text.trim() === "" || parse(text) !== null;
  const invalid = draft !== null && !isAmount(draft);

  // Sem os pontos de milhar para editar: apagar um dígito de "15.000" deixaria "15.00", que é 15.
  const edit = ({ currentTarget }: FocusEvent<HTMLInputElement>) => {
    if (invalid) return;
    flushSync(() => setDraft(written(false)));
    currentTarget.select();
  };

  return (
    <div>
      {/* Com a letra do navegador em 200% o campo desce para a linha de baixo, em vez de sair da tela. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <label htmlFor={inputId} className="min-w-0 flex-1 basis-28 text-balance text-md text-ink-2">
          {label}
        </label>
        <div
          className={cn(
            "flex h-11 w-44 max-w-full shrink-0 items-center gap-1.5 rounded-lg border bg-field px-3.5 focus-within:border-pen focus-within:outline focus-within:outline-1 focus-within:outline-pen",
            invalid ? "border-fail outline outline-1 outline-fail" : "border-control"
          )}
        >
          <span className="shrink-0 whitespace-nowrap text-ink-2" aria-hidden="true">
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
              if (isAmount(target.value)) onChange(parse(target.value));
            }}
            onBlur={() => {
              if (!invalid) setDraft(null);
            }}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
            // 16 px: abaixo disso o Safari do iPhone dá zoom na página ao focar o campo.
            className="h-full w-full min-w-0 bg-transparent text-right font-semibold tabular-nums focus:outline-none"
          />
        </div>
      </div>
      {invalid && (
        <p id={errorId} className="mt-1 text-right text-sm font-semibold text-fail">
          {t("not_a_number")}
        </p>
      )}
      <div className="relative flex h-11 items-center">
        <span
          className="h-2 w-full rounded-full bg-track forced-colors:border"
          aria-hidden="true"
        />
        <span
          className="forced-fill absolute left-0 h-2 rounded-full bg-pen"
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
          aria-valuetext={money(value ?? 0)}
          className={RANGE}
        />
      </div>
    </div>
  );
}
