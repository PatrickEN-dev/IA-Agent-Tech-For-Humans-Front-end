import type { Country } from "@/types/api";

/**
 * O que parece um número de Social Security ou um ITIN, que esta demonstração nunca pede.
 *
 * É a mesma regra do back-end (src/country/document.py), com as mesmas listas de teste. Aqui ela
 * existe para que o número nem saia do navegador. Se ele é plausível não importa, e a tela nunca
 * diz: "esse não é válido" seria um serviço de conferência.
 */

/** `detail.code` do 422 com que as outras portas do back-end recusam o mesmo número. */
export const SSN_REFUSED = "ssn_not_accepted";

/** Desfaz os disfarces que um copiar e colar traz: hífens tipográficos, dígitos largos, invisíveis. */
const tidy = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/[\u2010-\u2015\u2212\ufe63\uff0d]/g, "-")
    .replace(/\p{Cf}/gu, "");

const GAP = String.raw`(?:\s*[-./_]\s*|\s+)`;
/** Escrito em 3-2-4, em qualquer país. Nenhuma data, CPF, CEP, telefone ou ZIP tem esta forma. */
const WRITTEN = new RegExp(String.raw`(?<![\d-])\d{3}${GAP}\d{2}${GAP}\d{4}(?![\d-])`);

/** Nove dígitos juntos, ou em 3-3-3 e 3-6. Em 5-4 é um ZIP, e fica de fora. */
const TOGETHER =
  /(?<![\d$.,])(?<!\$ )(?:\d{9}|\d{3}[- ]\d{3}[- ]\d{3}(?![- ]\d{2}(?!\d))|\d{3}[- ]\d{6})(?![\d.,]\d|\d)/;

/** Nove dígitos depois das letras do ID: foi a máscara do campo que pôs o "AG-" na frente. */
const AFTER_AG = /(?<!\w)ag[- ]?\d(?:[- ]?\d){8}(?!\d)/i;

const NUMBER = String.raw`(?:number|no\.?|num\.?|card|#)`;
const NAME = String.raw`(?:ssn|s\.s\.n\.?|itin|taxpayer id|(?:social security|seguro social|soc sec|social) ${NUMBER}|n[uú]mero (?:do|de) (?:social security|seguro social))`;
const digitsFrom = (least: number) => String.raw`\d(?:[-. ]?\d){${least - 1},8}(?![\d]|[.,]\d)`;
/** "Não tenho SSN, ganho 3000": o que vem depois do nome é dinheiro, e não o número. */
const ABOUT_MONEY = String.raw`(?![^\d$]{0,20}(?<!\w)(?:make|earn|want|income|limit|raise|spend|ganho|quero|renda|limite|gasto)(?!\w))`;
/** Um número com nome. */
const NAMED = new RegExp(
  String.raw`(?<!\w)${NAME}(?!\w)${ABOUT_MONEY}[^\d$]{0,20}${digitsFrom(4)}`,
  "i"
);
const LAST_FOUR =
  /last (?:four|4)(?: digits)? of (?:my |your |the )?(?:ssn|social(?: security)?)(?: number)?[^\d$]{0,12}\d{4}(?!\d)/i;
/** "Social Security" também é uma renda ("$1850 a month"), então sozinho pede os nove dígitos. */
const SOCIAL = new RegExp(
  String.raw`(?<!\w)(?:${NAME}|social security|seguro social|(?:my|your|meu) social)(?!\w)[^\d$]{0,20}${digitsFrom(9)}`,
  "i"
);

const ANYWHERE = [WRITTEN, NAMED, LAST_FOUR, SOCIAL];
/** No Brasil, "ag 1234 56789-0" é como se escreve uma agência e uma conta. */
const IN_THE_US = [...ANYWHERE, TOGETHER, AFTER_AG];

export function looksLikeSsn(text: string, country: Country): boolean {
  const said = tidy(text);
  return (country === "US" ? IN_THE_US : ANYWHERE).some((rule) => rule.test(said));
}

/**
 * Nada além de nove dígitos, em qualquer agrupamento. O ID do cliente tem oito, então o nono é o
 * sinal de que aquilo é outra coisa. Fora da pergunta do ID, 00012-3456 seria um ZIP.
 */
export function onlyNineDigits(text: string): boolean {
  return /^\s*(?:ag)?(?:[-. /_]*\d){9}[-. /_]*$/i.test(tidy(text));
}

/**
 * O texto não pode sair do navegador. É a pergunta que todo campo livre faz antes de enviar.
 *
 * `asksDocument` diz que a pergunta em aberto é a do ID. No Brasil, nove dígitos ali são um CPF
 * incompleto, e a resposta continua sendo a de sempre.
 */
export function mustNotSend(text: string, country: Country, asksDocument = false): boolean {
  return (
    looksLikeSsn(text, country) || (asksDocument && country === "US" && onlyNineDigits(text))
  );
}
