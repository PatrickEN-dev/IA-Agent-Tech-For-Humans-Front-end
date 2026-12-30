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

/** 14:05 e 2:05 PM. Em inglês ninguém escreve o zero à esquerda, e a data dos cartões também não. */
export function formatTime(date: Date, locale: Locale): string {
  return date.toLocaleTimeString(locale, { timeStyle: "short" });
}

/** Impede que um valor escrito pelo back-end quebre de linha entre o "R$" e o número. */
export function keepMoneyTogether(text: string): string {
  return text.replace(/R\$ (?=\d)/g, "R$\u00a0");
}

/**
 * Um código com hífens, como BA-2026-7F3K9Q ou R4-ABOVE-CEILING. O navegador quebra a linha em
 * qualquer hífen, e meio protocolo no fim de uma linha parece outro número.
 *
 * A pontuação encostada vai junto. O código é desenhado como um bloco, e depois de um bloco a linha
 * pode quebrar: um ")" sozinho abria a linha seguinte.
 */
const CODE = /(\(?\b[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+\b[).,:;!?]*)/g;

/** O texto em pedaços, com cada código inteiro em um deles. */
export function splitCodes(text: string): { text: string; isCode: boolean }[] {
  return text
    .split(CODE)
    .map((part, index) => ({ text: part, isCode: index % 2 === 1 }))
    .filter((part) => part.text !== "");
}

/**
 * Data e hora de um registro. `null` se o servidor mandou algo que não é data.
 *
 * Em português a data é a de um extrato, 30/12/2026. Em inglês o mês vai escrito, 30 Dec 2026,
 * porque 12/30 e 30/12 dependem do país de quem lê. É a mesma forma dos textos do back-end, que
 * aparecem ao lado do cartão. As partes são montadas aqui: o Intl britânico escreve "Sept".
 */
export function formatDateTime(value: string, locale: Locale): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (locale === "pt-BR") {
    return date.toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
  }
  const month = date.toLocaleString("en-US", { month: "short" });
  return `${date.getDate()} ${month} ${date.getFullYear()}, ${formatTime(date, locale)}`;
}
