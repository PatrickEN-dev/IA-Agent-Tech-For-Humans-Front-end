import type { Country } from "@/types/api";

/** O cifrão que cada país pode escrever. O da outra moeda não é tirado, e aí o valor é recusado. */
const SIGN: Record<Country, RegExp> = { BR: /R\$/g, US: /(?:US)?\$/g };

/**
 * A forma decide o que é cada separador, e não o idioma da tela: três dígitos depois dele são
 * milhar, um ou dois são centavos. Assim "4.500", "4,500" e "4500,50" valem o que parecem valer.
 */
const NUMBER = /^(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,](\d{1,2}))?$/;

function readNumber(digits: string): number | null {
  const match = digits.replace(/[.,]$/, "").match(NUMBER);
  if (!match) return null;
  return Number(`${match[1].replace(/[.,]/g, "")}.${match[2] ?? "0"}`);
}

/**
 * Um valor digitado em um campo, na moeda da conta. `null` se não é um número, ou se veio na outra
 * moeda: nada aqui é convertido, então "R$ 5.000" em uma conta em dólares precisa ser perguntado.
 */
export function parseAmount(text: string, country: Country): number | null {
  return readNumber(text.replace(SIGN[country], "").replace(/\s/g, ""));
}

// ---------------------------------------------------------------- o valor no meio de uma frase

const SCALES = {
  mil: 1e3,
  k: 1e3,
  thousand: 1e3,
  grand: 1e3,
  mi: 1e6,
  milhao: 1e6,
  milhoes: 1e6,
  million: 1e6,
};

/** O único número da frase. Encostado em letra, traço, barra ou sinal ele é outra coisa: data, protocolo, "+500". */
const AMOUNT = new RegExp(
  String.raw`(?<![\w.,/+-])(?<!\+ )(\d[\d.,]*) ?(?:(${Object.keys(SCALES).join("|")})(?!\w))?(?![\w%/:-])`
);

const SAYS_REAIS = /r\$|\b(?:real|reais|brl)\b/;
const SAYS_DOLLARS = /us\$|\b(?:dolar(?:es)?|dollars?|bucks|usd)\b/;

const WANTS =
  /\b(?:limites?|credito?|aument\w+|sub(?:ir|a)|sobe|quer\w+|gostaria|preciso|pedir|limits?|increase|raise|want|need|would like|i d like)\b/;

/**
 * Frases com um valor que não é o limite pedido. Na dúvida a barra não aparece: ela não pode dizer uma coisa e o
 * banco, que lê a frase inteira, responder outra.
 */
const NOT_A_LIMIT = [
  // Uma conta a partir do limite de hoje: "mais 500", "aumenta em 500", "10%", "o dobro".
  /\b(?:mais|more|extra|another|additional|adicion\w+|acrescent\w+|plus|higher|dobr\w+|doubl\w+|twice|tripl\w+|metade|half)\b/,
  /%|\bpor cento\b|\bpercent\b/,
  /\b(?:em|by|in|aument\w+(?: de)?|subir|suba|sobe|increase(?: of)?|raise(?: of)?|add) (?:u?[rs]*\$ ?)?\d/,
  // Uma redução.
  /\b(?:reduz\w*|reduc\w*|diminu\w*|a?baix\w+|cort\w+|menos|menor|lower\w*|decreas\w*|cut|less|drop)\b/,
  // Uma recusa.
  /\b(?:nao|nunca|sem|not|don ?t|never|without)\b/,
  // Renda, contas, câmbio, score, ou um valor por mês.
  /\b(?:renda|salari\w*|ganh\w+|receb\w+|gast\w+|despesas?|alugue\w*|divid\w+|dev[eo]\w*|parcel\w+|fatura|score|pontos?|cpf|protocolo|cota\w+|cambio|convert\w*|troc\w+|euros?|libras?|pesos?|ienes?)\b/,
  /\b(?:income|salary|wages?|earn\w*|i make|spen[dt]\w*|expenses?|rent|debts?|owe|bills?|points?|exchang\w*|rates?|pounds?|yen)\b/,
  /\b(?:compr\w+|buy) (?:u?[rs]*\$ ?)?\d/,
  /\bmensa\w+|\banua\w+|\b(?:month|year|week)ly\b|(?:\b(?:por|ao|cada|per|a|every) |\/ ?)(?:mes|ano|semana|dia|hora|month|year|week|day|hour)\b/,
];

/** Abaixo disto o banco pergunta antes de supor, porque "quero 5" costuma ser 5 mil. Acima do outro ele recusa. */
const [LEAST, MOST] = [100, 1_000_000];

/**
 * O limite que uma frase ainda não enviada pede, ou `null` se ela não diz um valor só e sem dúvida.
 *
 * `answering`: o banco acabou de perguntar o valor, e então "900" basta.
 */
export function wantedLimit(text: string, country: Country, answering: boolean): number | null {
  const said = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, " ")
    .replace(/\s+/g, " ");
  if (!answering && !WANTS.test(said)) return null;
  if ((country === "BR" ? SAYS_DOLLARS : SAYS_REAIS).test(said)) return null;
  if (NOT_A_LIMIT.some((other) => other.test(said))) return null;
  if (said.match(/\d[\d.,]*/g)?.length !== 1) return null;

  // Com o cifrão colado, o que vem antes do número é ele.
  const match = said.replace(/(?:r|us)?\$ ?/g, " ").match(AMOUNT);
  if (!match || /^0\d/.test(match[1])) return null;
  const [, digits, scale] = match;
  const number = readNumber(digits);
  // "1.500 mil" pode ser 1.500 ou 1,5 milhão.
  if (number === null || (scale && /[.,]\d{3}/.test(digits))) return null;
  const value = Math.round(number * (scale ? SCALES[scale as keyof typeof SCALES] : 1) * 100) / 100;
  return value >= LEAST && value <= MOST ? value : null;
}

// ---------------------------------------------------------------- a régua do simulador

export interface Scale {
  min: number;
  max: number;
  step: number;
}

/** Uma régua que cobre os valores dados, com fim e passo redondos. */
export function scaleFor(...values: number[]): Scale {
  const target = Math.max(1000, ...values) * 1.2;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const max = [1, 1.5, 2, 3, 5, 7.5, 10].map((n) => n * magnitude).find((n) => n >= target)!;
  const step = magnitude / 100 || 1;
  return { min: 0, max, step };
}
