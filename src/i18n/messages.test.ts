import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import ptBR from "../../messages/pt-BR.json";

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
