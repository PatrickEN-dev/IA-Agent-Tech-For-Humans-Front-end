import { describe, expect, it } from "vitest";
import { parseBlocks, plainText, splitBold } from "./blocks";

/** Rótulos das linhas que viraram tabela. */
function labels(content: string): string[] {
  return parseBlocks(content).flatMap((block) =>
    block.type === "kv" ? block.rows.map((row) => row.label) : []
  );
}

describe("linhas de dados", () => {
  it.each([
    ["Limite atual: R$ 500,00\nScore: 315\nTeto do score: R$ 1.000,00", 3],
    ["Current limit: R$ 500.00\nScore: 315\nScore ceiling: R$ 1,000.00", 3],
    // Os rótulos em inglês que a regra antiga recusava, e a tabela saía pela metade.
    ["Your current limit: R$ 500.00\nScore: 315\nCeiling for your score: R$ 1,000.00", 3],
    ["Maximum for your score: R$ 1,000.00", 1],
    ["Score-based ceiling: R$ 1,000.00", 1],
    ["Your score's ceiling: R$ 1,000.00", 1],
    ["Your score’s ceiling: R$ 1,000.00", 1],
    ["Updated at: Dec 30, 2026, 11:27 a.m.\nSource: live", 2],
    ["Updated at: 12/30/2026, 11:27 a.m.", 1],
    ["Updated at: 30/12/2026 11:27 (Brasília time)", 1],
    [
      "Monthly income: R$ 5,000.00\nEmployment: self-employed\nDependents: 0\nOutstanding debt: no",
      4,
    ],
    [
      "Renda mensal: R$ 5.000,00\nTipo de trabalho: autônomo\nDependentes: 0\nDívidas em aberto: não",
      4,
    ],
  ])("%j tem %d linhas", (content, count) => {
    expect(labels(content)).toHaveLength(count);
  });

  it.each([
    "Dica: fale com a gente quando quiser",
    "Let's try again: what is your full name?",
    "Got it: 529.982.247-25.",
    "I can help you with:",
    "First, I need to know one thing: your CPF",
    "1 USD = 5.43 BRL (live rate)",
    "Veja em https://exemplo.com",
  ])("%j continua sendo texto", (content) => {
    expect(labels(content)).toEqual([]);
    expect(parseBlocks(content)[0]).toEqual({ type: "p", text: content });
  });
});

describe("parágrafos e listas", () => {
  it("separa por linha em branco e junta os itens seguidos", () => {
    expect(parseBlocks("Olá!\nTudo bem?\n\nPosso ajudar com:\n- Limite\n• Câmbio\n\nTchau")).toEqual([
      { type: "p", text: "Olá!\nTudo bem?" },
      { type: "p", text: "Posso ajudar com:" },
      { type: "ul", items: ["Limite", "Câmbio"] },
      { type: "p", text: "Tchau" },
    ]);
  });

  it("nenhum texto se perde, mesmo sem formato reconhecido", () => {
    expect(parseBlocks("")).toEqual([]);
    expect(parseBlocks("<b>oi</b>")).toEqual([{ type: "p", text: "<b>oi</b>" }]);
    expect(parseBlocks("-5 pontos")).toEqual([{ type: "p", text: "-5 pontos" }]);
  });

  it("a leitura em voz alta não soletra os asteriscos", () => {
    expect(plainText("Limite: **R$ 500,00**")).toBe("Limite: R$ 500,00");
  });

  it("o CPF mascarado não é negrito", () => {
    // Aparecia como "450.*.*-78": os asteriscos do meio sumiam como se fossem uma marca.
    const line = "CPF: 450.***.***-78";
    expect(splitBold(line)).toEqual([{ text: line, bold: false }]);
    expect(plainText(line)).toBe(line);
    expect(splitBold("Seu **limite** hoje")).toEqual([
      { text: "Seu ", bold: false },
      { text: "limite", bold: true },
      { text: " hoje", bold: false },
    ]);
  });
});
