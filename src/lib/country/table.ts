import type { Country, Currency, Employment, Expects, Locale } from "@/types/api";

/**
 * Tudo que muda entre os dois países e não é texto. O que é texto está em messages/us, por cima do
 * catálogo comum. Uma tela que precisa de um `if` por país provavelmente quer um campo daqui.
 */
interface CountryRules {
  currency: Currency;
  /** Como a moeda se escreve em cada idioma, já com o espaço que não quebra a linha. */
  sign: Record<Locale, string>;
  /** O que identifica o cliente: diz a pergunta, a máscara e o texto de ajuda do campo. */
  document: Extract<Expects, "cpf" | "customer_id">;
  /** O banco americano não pergunta por dependentes, e a API recusa a resposta com 422. */
  asksDependents: boolean;
  /**
   * Uma recusa diz os motivos que mais pesaram, e o cartão diz que aquilo é uma demonstração. O teto do
   * score pode explicar, mas nunca é o motivo.
   */
  namesReasons: boolean;
  /** As respostas prontas do câmbio, em `chips`: a moeda da conta, e as que alguém deste país procura. */
  home: `currency_${string}`;
  foreign: readonly `currency_${string}`[];
  /** Os tipos de trabalho da entrevista, cada um com o seu texto em `chips`. */
  employment: readonly { code: Employment; text: `employment_${string}` }[];
}

export const COUNTRIES = {
  BR: {
    currency: "BRL",
    sign: { "pt-BR": "R$\u00a0", en: "R$\u00a0" },
    document: "cpf",
    asksDependents: true,
    namesReasons: false,
    home: "currency_brl",
    foreign: ["currency_usd", "currency_eur", "currency_gbp", "currency_jpy", "currency_ars"],
    employment: [
      { code: "CLT", text: "employment_clt" },
      { code: "AUTONOMO", text: "employment_self" },
      { code: "MEI", text: "employment_mei" },
      { code: "PUBLICO", text: "employment_public" },
      { code: "APOSENTADO", text: "employment_retired" },
      { code: "DESEMPREGADO", text: "employment_none" },
    ],
  },
  US: {
    currency: "USD",
    // Em português o cifrão sozinho é lido como real.
    sign: { "pt-BR": "US$\u00a0", en: "$" },
    document: "customer_id",
    asksDependents: false,
    namesReasons: true,
    home: "currency_usd",
    foreign: ["currency_eur", "currency_gbp", "currency_mxn", "currency_cad", "currency_jpy"],
    employment: [
      { code: "FULL_TIME", text: "employment_full_time" },
      { code: "PART_TIME", text: "employment_part_time" },
      { code: "SELF_EMPLOYED", text: "employment_self" },
      { code: "RETIRED", text: "employment_retired" },
      { code: "OTHER_INCOME", text: "employment_other_income" },
      { code: "NO_INCOME", text: "employment_none" },
    ],
  },
} as const satisfies Record<Country, CountryRules>;

/** Na ordem do controle da primeira tela. */
export const COUNTRY_CODES = ["US", "BR"] as const satisfies readonly Country[];

/** Onde cada idioma começa, enquanto ninguém escolheu nem entrou. O idioma não decide mais nada. */
export const DEFAULT_COUNTRY: Record<Locale, Country> = { "pt-BR": "BR", en: "US" };

export function isCountry(value: unknown): value is Country {
  return value === "BR" || value === "US";
}
