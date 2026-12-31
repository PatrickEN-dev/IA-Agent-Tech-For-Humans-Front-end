import { describe, expect, it } from "vitest";
import { formatAmount, formatDateTime, formatMoney, formatTime, keepMoneyTogether, splitCodes } from "./format";

describe("formatMoney", () => {
  it.each([
    [15000, "R$ 15.000,00", "R$ 15,000.00"],
    [1000000, "R$ 1.000.000,00", "R$ 1,000,000.00"],
    [1234.5, "R$ 1.234,50", "R$ 1,234.50"],
    [0, "R$ 0,00", "R$ 0.00"],
    [-50, "-R$ 50,00", "-R$ 50.00"],
  ])("%d", (value, portuguese, english) => {
    // O espaço é o fixo (nbsp), para o valor nunca quebrar de linha depois do "R$".
    expect(formatMoney(value, "pt-BR", "BR").replace("\u00a0", " ")).toBe(portuguese);
    expect(formatMoney(value, "en", "BR").replace("\u00a0", " ")).toBe(english);
  });

  it.each([
    [15000, "US$ 15.000,00", "$15,000.00"],
    [-50, "-US$ 50,00", "-$50.00"],
  ])("%d em uma conta americana", (value, portuguese, english) => {
    expect(formatMoney(value, "pt-BR", "US").replace("\u00a0", " ")).toBe(portuguese);
    expect(formatMoney(value, "en", "US")).toBe(english);
  });

  it("em uma tabela o valor vai sem a moeda", () => {
    expect(formatAmount(1500, "pt-BR")).toBe("1.500,00");
    expect(formatAmount(1500, "en")).toBe("1,500.00");
  });
});

describe("formatTime", () => {
  it("segue o relógio de cada idioma", () => {
    const afternoon = new Date(2026, 11, 30, 14, 5);
    expect(formatTime(afternoon, "pt-BR")).toBe("14:05");
    expect(formatTime(afternoon, "en")).toMatch(/^2:05\sPM$/);
  });
});

describe("formatDateTime", () => {
  it("em português é a data de um extrato, e em inglês o mês vai por extenso", () => {
    const moment = new Date(2026, 11, 30, 14, 5).toISOString();
    expect(formatDateTime(moment, "pt-BR", "BR")).toBe("30/12/2026, 14:05");
    expect(formatDateTime(moment, "en", "BR")).toMatch(/^30 Dec 2026, 2:05\sPM$/);
    // O back-end escreve "Sep", e o inglês britânico do navegador escreveria "Sept".
    const september = new Date(2026, 8, 3, 9, 0).toISOString();
    expect(formatDateTime(september, "en", "BR")).toMatch(/^3 Sep 2026, /);
  });

  it("em uma conta americana o mês vem antes do dia, e em português nada muda", () => {
    const moment = new Date(2026, 11, 30, 14, 5).toISOString();
    expect(formatDateTime(moment, "en", "US")).toMatch(/^Dec 30, 2026, 2:05\sPM$/);
    expect(formatDateTime(moment, "pt-BR", "US")).toBe("30/12/2026, 14:05");
  });

  it("o que não é data não vira um horário inventado", () => {
    expect(formatDateTime("ontem", "pt-BR", "BR")).toBeNull();
  });
});

describe("splitCodes", () => {
  const codes = (text: string) =>
    splitCodes(text)
      .filter((part) => part.isCode)
      .map((part) => part.text);

  it("um ID do cliente fica inteiro, também mascarado", () => {
    expect(codes("Conta AG-4827-1936, ou AG-****-1936.")).toEqual(["AG-4827-1936,", "AG-****-1936."]);
  });

  it("separa protocolos e regras, e nada se perde", () => {
    const text = "Protocolo BA-2026-7F3K9Q e regra R4-ABOVE-CEILING";
    expect(codes(text)).toEqual(["BA-2026-7F3K9Q", "R4-ABOVE-CEILING"]);
    expect(splitCodes(text).map((part) => part.text).join("")).toBe(text);
  });

  it("a pontuação encostada fica com o código, para não abrir sozinha a linha seguinte", () => {
    const text = "Pedido (protocolo BA-2026-7F3K9Q): recusado pela regra (R4-ABOVE-CEILING).";
    expect(codes(text)).toEqual(["BA-2026-7F3K9Q):", "(R4-ABOVE-CEILING)."]);
    expect(splitCodes(text).map((part) => part.text).join("")).toBe(text);
  });

  it("palavras com hífen, CPF e datas continuam texto", () => {
    expect(codes("sign-in com o 529.982.247-25 em 2026-12-30, bem-vindo")).toEqual([]);
  });
});

describe("keepMoneyTogether", () => {
  it("troca só o espaço que separa o símbolo do número", () => {
    expect(keepMoneyTogether("de R$ 500,00 para R$ 1.000,00 (em R$ mesmo)")).toBe(
      "de R$\u00a0500,00 para R$\u00a01.000,00 (em R$ mesmo)"
    );
  });
});
