"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCountryChoice } from "@/lib/country/CountryProvider";
import { COUNTRY_CODES, DEFAULT_COUNTRY } from "@/lib/country/table";
import { cn } from "@/lib/utils";
import type { Country } from "@/types/api";

/**
 * De que país são os clientes da lista, e portanto a moeda, o documento e as regras da conta.
 *
 * Só existe na porta: depois que alguém entra, o país é o da conta. Vem antes do texto da lista, que muda
 * de altura enquanto a do outro país não chega.
 */
export function CountryControl({ onChoose }: { onChoose: (country: Country) => void }) {
  const t = useTranslations("entry.country");
  const first = DEFAULT_COUNTRY[useLocale()];
  const { country, canChoose } = useCountryChoice();
  if (!canChoose) return null;

  // O país em que o idioma começa vem primeiro. A ordem não muda com a escolha.
  const codes = [first, ...COUNTRY_CODES.filter((code) => code !== first)];

  return (
    <div role="group" aria-label={t("label")} className="mt-0.5 flex flex-wrap gap-x-[22px]">
      {codes.map((code) => {
        const isPicked = code === country;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={isPicked}
            onClick={() => {
              if (!isPicked) onChoose(code);
            }}
            className={cn(
              "min-h-11 text-md underline-offset-[0.4em]",
              isPicked
                ? "font-bold text-ink underline decoration-2"
                : "text-ink-2 hover:text-ink"
            )}
          >
            {t(code)}
          </button>
        );
      })}
    </div>
  );
}
