import { describe, expect, it } from "vitest";
import { formatMoney, formatTime, keepMoneyTogether } from "./format";

describe("formatMoney", () => {
  it.each([
    [15000, "R$ 15.000,00", "R$ 15,000.00"],
    [1000000, "R$ 1.000.000,00", "R$ 1,000,000.00"],
    [1234.5, "R$ 1.234,50", "R$ 1,234.50"],
    [0, "R$ 0,00", "R$ 0.00"],
    [-50, "-R$ 50,00", "-R$ 50.00"],
  ])("%d", (value, portuguese, english) => {
    // O espaço é o fixo (nbsp), para o valor nunca quebrar de linha depois do "R$".
    expect(formatMoney(value, "pt-BR").replace("\u00a0", " ")).toBe(portuguese);
    expect(formatMoney(value, "en").replace("\u00a0", " ")).toBe(english);
  });
});

describe("formatTime", () => {
  it("segue o relógio de cada idioma", () => {
    const afternoon = new Date(2026, 11, 30, 14, 5);
    expect(formatTime(afternoon, "pt-BR")).toBe("14:05");
    expect(formatTime(afternoon, "en")).toMatch(/^02:05\sPM$/);
  });
});

describe("keepMoneyTogether", () => {
  it("troca só o espaço que separa o símbolo do número", () => {
    expect(keepMoneyTogether("de R$ 500,00 para R$ 1.000,00 (em R$ mesmo)")).toBe(
      "de R$\u00a0500,00 para R$\u00a01.000,00 (em R$ mesmo)"
    );
  });
});
