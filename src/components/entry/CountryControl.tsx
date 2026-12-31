"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCountryChoice } from "@/lib/country/CountryProvider";
import { COUNTRY_CODES, DEFAULT_COUNTRY } from "@/lib/country/table";
import { cn } from "@/lib/utils";
import type { Country } from "@/types/api";

/**
 * De que país são os clientes da lista, e portanto a moeda, o documento e as regras da conta. Some com uma API
 * antiga, que não conhece países.
 */
export function CountryControl({ onChoose }: { onChoose: (country: Country) => void }) {
  const t = useTranslations("entry.country");
  const first = DEFAULT_COUNTRY[useLocale()];
  const { country, canChoose } = useCountryChoice();
  if (!canChoose) return null;

  // O país em que o idioma começa vem primeiro. A ordem não muda com a escolha.
  const codes = [first, ...COUNTRY_CODES.filter((code) => code !== first)];

  return (
    <div
      role="group"
      aria-label={t("label")}
      className="mx-5 mb-2 mt-1 flex flex-wrap rounded-bubble bg-quiet p-1 md:mx-6"
    >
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
              "min-h-11 flex-1 rounded-full px-3 text-md font-semibold",
              isPicked ? "forced-fill bg-page text-ink" : "text-ink-2 hover:text-ink"
            )}
          >
            {t(code)}
          </button>
        );
      })}
    </div>
  );
}
