import type { Locale } from "@/types/api";

const money = {
  "pt-BR": new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  en: new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
} satisfies Record<Locale, Intl.NumberFormat>;

/**
 * Valor em reais, escrito como o back-end escreve em cada idioma: R$ 15.000,00 e R$ 15,000.00.
 *
 * O `style: "currency"` do Intl não serve: em inglês ele escreve "R$15,000.00", sem o espaço, e
 * a mesma tela mostraria o mesmo valor de dois jeitos.
 */
export function formatMoney(value: number, locale: Locale): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}R$\u00a0${money[locale].format(Math.abs(value))}`;
}

export function formatTime(date: Date, locale: Locale): string {
  return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

/** Impede que um valor escrito pelo back-end quebre de linha entre o "R$" e o número. */
export function keepMoneyTogether(text: string): string {
  return text.replace(/R\$ (?=\d)/g, "R$\u00a0");
}

/** Data e hora de um registro. `null` se o servidor mandou algo que não é data. */
export function formatDateTime(value: string, locale: Locale): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}
