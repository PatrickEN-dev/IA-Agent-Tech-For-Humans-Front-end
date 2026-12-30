import { useLocale, useTranslations } from "next-intl";

/** Tempo e custo, escritos do mesmo jeito abaixo das respostas e na página de números. */
export function useQuantity() {
  const locale = useLocale();
  const t = useTranslations("trace");
  const number = (value: number, options?: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, options).format(value);

  return {
    duration(ms: number): string {
      if (ms < 1) return t("under_1_ms");
      if (ms < 1000) return `${number(ms, { maximumFractionDigits: 0 })}\u00a0ms`;
      return `${number(ms / 1000, { maximumFractionDigits: 1 })}\u00a0s`;
    },
    /** Uma chamada custa frações de centavo: com duas casas, todas virariam zero. */
    cost: (usd: number): string => `US$\u00a0${number(usd, { maximumSignificantDigits: 2 })}`,
  };
}
