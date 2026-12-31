import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import ptBR from "../../messages/pt-BR.json";
import { overlay } from "@/lib/country/overlay";
import { LOCALES, MESSAGES, US_MESSAGES } from "@/test/messages";

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[prefix + key, value] as [string, string]]
      : flatten(value, `${prefix}${key}.`)
  );
}

const CATALOGUES = { "pt-BR": flatten(ptBR), en: flatten(en) };
const names = (text: string, pattern: RegExp) =>
  [...text.matchAll(pattern)].map((match) => match[1]).sort();
const params = (text: string) => names(text, /\{(\w+)/g);
const tags = (text: string) => names(text, /<(\w+)>/g);

describe("catálogos de mensagens", () => {
  it("têm as mesmas chaves nos dois idiomas", () => {
    const keys = (entries: [string, string][]) => entries.map(([key]) => key);
    expect(keys(CATALOGUES.en)).toEqual(keys(CATALOGUES["pt-BR"]));
  });

  it("usam os mesmos parâmetros e marcas em cada chave", () => {
    const translated = new Map(CATALOGUES.en);
    const different = CATALOGUES["pt-BR"].filter(
      // As categorias do plural (one, other) também aparecem na lista e também precisam casar.
      ([key, text]) => {
        const other = translated.get(key)!;
        return `${params(text)}${tags(text)}` !== `${params(other)}${tags(other)}`;
      }
    );
    expect(different).toEqual([]);
  });

  it.each(["pt-BR", "en"] as const)("todo texto em %s é um ICU válido e não vazio", (locale) => {
    const messages = locale === "en" ? en : ptBR;
    const failures: string[] = [];
    // Aqui as chaves vêm do próprio arquivo, então a checagem de tipo por chave não se aplica.
    const t = createTranslator({
      locale,
      messages,
      onError: (error) => failures.push(error.message),
    }).markup as unknown as (key: string, values: Record<string, unknown>) => string;
    for (const [key, text] of CATALOGUES[locale]) {
      const values = Object.fromEntries([
        ...params(text).map((name) => [name, 2]),
        ...tags(text).map((name) => [name, (chunks: string) => chunks]),
      ]);
      expect(t(key, values).trim(), key).not.toBe("");
    }
    expect(failures).toEqual([]);
  });

  it("em inglês o número do pedido é uma referência: protocol é outra coisa", () => {
    const texts = CATALOGUES.en.map(([key, text]) => [key, text.replace(/\{\w+\}/g, "")]);
    expect(texts.filter(([, text]) => /protocol/i.test(text))).toEqual([]);
  });

  it("não usam travessão, que o projeto evita nos textos para o cliente", () => {
    const all = [...CATALOGUES["pt-BR"], ...CATALOGUES.en];
    expect(all.filter(([, text]) => text.includes("—"))).toEqual([]);
  });
});

describe("textos de uma conta americana", () => {
  const american = { "pt-BR": flatten(US_MESSAGES["pt-BR"] as Tree), en: flatten(US_MESSAGES.en as Tree) };
  const signature = (text: string) => `${params(text)}${tags(text)}`;

  it("mudam as mesmas chaves nos dois idiomas, e todas existem no catálogo comum", () => {
    const keys = american.en.map(([key]) => key);
    expect(american["pt-BR"].map(([key]) => key)).toEqual(keys);
    for (const locale of LOCALES) {
      const common = new Map(CATALOGUES[locale]);
      const wrong = american[locale].filter(
        ([key, text]) => !common.has(key) || signature(common.get(key)!) !== signature(text)
      );
      expect(wrong).toEqual([]);
    }
  });

  /** O que uma conta americana nunca mostra, e a página do projeto, que fala dos testes do Brasil. */
  const NOT_SHOWN = [
    /^how\./,
    /^composer\.(field\.cpf|placeholder\.dependents)$/,
    /^chips\.(generate_cpf|employment_(clt|mei|public)|dependents_\d|currency_brl)\./,
    /^(flow\.step|credit\.simulator)\.dependents$/,
  ];

  it.each(LOCALES)("%s: não falam de CPF, reais nem de nada que só existe no Brasil", (locale) => {
    const all = flatten(overlay(MESSAGES[locale], US_MESSAGES[locale]) as unknown as Tree);
    // "Dados reais" são dados de verdade, e não a moeda.
    const brazilian =
      /\b(CPF|CEP|CLT|MEI|Pix|Brazilian|dependents|dependentes|Maria|Fernanda|Camila)\b|R\$|(?<!dados )\breais\b/i;
    const shown = all.filter(([key]) => !NOT_SHOWN.some((pattern) => pattern.test(key)));
    expect(shown.filter(([, text]) => brazilian.test(text))).toEqual([]);
  });

  it("não dizem que as regras americanas vieram do desafio, e em português é score FICO", () => {
    // A tabela do desafio é a brasileira. Os números americanos foram inventados aqui, e o README diz isso.
    const shown = [...american.en, ...american["pt-BR"]];
    expect(shown.filter(([, text]) => /technical challenge|desafio técnico/.test(text))).toEqual([]);
    expect(american["pt-BR"].filter(([, text]) => /FICO score/.test(text))).toEqual([]);
  });

  it("em inglês a grafia é a americana", () => {
    const british = /recognis|\bmaths\b|cancelled|authoris|colour|behaviour/i;
    expect([...CATALOGUES.en, ...american.en].filter(([, text]) => british.test(text))).toEqual([]);
  });
});
