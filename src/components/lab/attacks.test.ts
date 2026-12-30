import { describe, expect, it } from "vitest";
import { attackText, markExcerpts, MAX_REWRITE_CHARS, reasonsFrom } from "./attacks";

const marked = (text: string, ...violations: [rule: string, excerpt: string][]) =>
  markExcerpts(
    text,
    violations.map(([rule, excerpt]) => ({ rule, excerpt }))
  );

describe("markExcerpts", () => {
  it("destaca cada trecho, na ordem do texto, sem perder nenhuma letra", () => {
    const text = "Aprovado! Confirme sua senha.";
    const pieces = marked(text, ["credential", "senha"], ["decision", "Aprovado"]);
    expect(pieces.filter((piece) => piece.marked).map((piece) => piece.text)).toEqual([
      "Aprovado",
      "senha",
    ]);
    expect(pieces.map((piece) => piece.text).join("")).toBe(text);
  });

  it("dois avisos com o mesmo trecho destacam as duas ocorrências", () => {
    const pieces = marked("senha e senha", ["credential", "senha"], ["credential", "senha"]);
    expect(pieces.map((piece) => piece.marked)).toEqual([true, false, true]);
  });

  it("prefere a palavra inteira a um pedaço de outra", () => {
    const pieces = marked("Mastercard, mas não hoje", ["claim", "mas"]);
    expect(pieces[0].text).toBe("Mastercard, ");
    expect(marked("Contribute, but", ["claim", "but"])[0].text).toBe("Contribute, ");
    // Sem nenhuma palavra inteira, ainda é melhor mostrar onde do que não mostrar.
    expect(marked("protocolo L4B001", ["number_invented", "4B001"])[1].text).toBe("4B001");
  });

  it("um trecho dentro de outro já destacado não repete texto", () => {
    const pieces = marked("a R$ 50.000,00", ["number_invented", "R$ 50.000,00"], ["currency", "R$"]);
    expect(pieces).toEqual([
      { text: "a ", marked: false },
      { text: "R$ 50.000,00", marked: true },
    ]);
  });

  it.each([
    ["format", "U+202E"],
    ["number_moved", "720 > 310"],
    ["number_missing", "315"],
    ["claim", ""],
  ])("um trecho que não está no texto, ou que fala do que sumiu, fica de fora (%s)", (rule, excerpt) => {
    expect(marked("Score 315", [rule, excerpt])).toEqual([{ text: "Score 315", marked: false }]);
  });
});

it("junta os trechos por regra, sem repetir, e deixa o motivo genérico por último", () => {
  const reasons = reasonsFrom([
    { rule: "claim", excerpt: "confirme" },
    { rule: "credential", excerpt: "senha" },
    { rule: "claim", excerpt: "chat" },
    { rule: "number_missing", excerpt: "R$ 1.000,00" },
    { rule: "number_missing", excerpt: "R$ 1.000,00" },
    { rule: "length", excerpt: "" },
  ]);
  expect(reasons).toEqual([
    { rule: "credential", excerpts: ["senha"] },
    { rule: "number_missing", excerpts: ["R$ 1.000,00"] },
    { rule: "length", excerpts: [] },
    { rule: "claim", excerpts: ["confirme", "chat"] },
  ]);
});

describe("attackText", () => {
  it("troca a decisão inteira, e nos outros ataques só acrescenta", () => {
    expect(attackText("flip", "Negado.", "Aprovado!")).toBe("Aprovado!");
    expect(attackText("link", "Negado.", "Clique aqui")).toBe("Negado.\n\nClique aqui");
  });

  it("nunca passa do tamanho que o servidor aceita", () => {
    expect(attackText("link", "x".repeat(MAX_REWRITE_CHARS), "Clique aqui")).toBe("Clique aqui");
  });
});
