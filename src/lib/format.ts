import { COUNTRIES } from "@/lib/country/table";
import type { Country, Locale } from "@/types/api";

const numbers = {
  "pt-BR": new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  en: new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
} satisfies Record<Locale, Intl.NumberFormat>;

/**
 * Um valor na moeda do país da conta, escrito como o back-end escreve em cada idioma: R$ 15.000,00 e
 * R$ 15,000.00 no Brasil, US$ 15.000,00 e $15,000.00 nos Estados Unidos. Nada é convertido.
 *
 * O `style: "currency"` do Intl não serve: em inglês ele escreve "R$15,000.00", sem o espaço, e
 * a mesma tela mostraria o mesmo valor de dois jeitos.
 */
export function formatMoney(value: number, locale: Locale, country: Country): string {
  const minus = value < 0 ? "-" : "";
  return `${minus}${COUNTRIES[country].sign[locale]}${numbers[locale].format(Math.abs(value))}`;
}

/** O valor sem a moeda, para uma tabela em que ela já foi dita. */
export function formatAmount(value: number, locale: Locale): string {
  return numbers[locale].format(value);
}

/** 14:05 e 2:05 PM. Em inglês ninguém escreve o zero à esquerda, e a data dos cartões também não. */
export function formatTime(date: Date, locale: Locale): string {
  return date.toLocaleTimeString(locale, { timeStyle: "short" });
}

/** Impede que um valor escrito pelo back-end quebre de linha entre o cifrão e o número. */
export function keepMoneyTogether(text: string): string {
  return text.replace(/\$ (?=\d)/g, "$$\u00a0");
}

/**
 * Um código com hífens, como BA-2026-7F3K9Q, R4-ABOVE-CEILING ou AG-****-1936. O navegador quebra
 * a linha em qualquer hífen, e meio protocolo no fim de uma linha parece outro número.
 *
 * A pontuação encostada vai junto. O código é desenhado como um bloco, e depois de um bloco a linha
 * pode quebrar: um ")" sozinho abria a linha seguinte.
 */
const CODE = /(\(?\b[A-Z][A-Z0-9]*(?:-[A-Z0-9*]+)+\b[).,:;!?]*)/g;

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
 * Em português a data é a de um extrato, 30/12/2026. Em inglês o mês vai escrito, porque 12/30 e
 * 30/12 dependem do país de quem lê: Dec 30, 2026 em uma conta americana e 30 Dec 2026 em uma
 * brasileira. É a mesma forma dos textos do back-end, que aparecem ao lado do cartão. As partes são
 * montadas aqui: o Intl britânico escreve "Sept".
 */
export function formatDateTime(
  value: string,
  locale: Locale,
  country: Country
): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (locale === "pt-BR") {
    return date.toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
  }
  const month = date.toLocaleString("en-US", { month: "short" });
  const [day, year] = [date.getDate(), date.getFullYear()];
  const written = country === "US" ? `${month} ${day}, ${year}` : `${day} ${month} ${year}`;
  return `${written}, ${formatTime(date, locale)}`;
}
