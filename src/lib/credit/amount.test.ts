import { describe, expect, it } from "vitest";
import { parseReais, scaleFor } from "./amount";

describe("parseReais", () => {
  it.each([
    ["4500", 4500],
    ["4.500", 4500],
    ["4,500", 4500],
    ["4500,50", 4500.5],
    ["R$ 1.234.567,89", 1234567.89],
    ["1,234.5", 1234.5],
    ["4500,", 4500],
    ["0", 0],
  ])("%s vale %d", (text, value) => {
    expect(parseReais(text)).toBe(value);
  });

  it.each(["", "abc", "10 mil", "-500", "1.2.3", "12.34.567"])("%j não é um valor", (text) => {
    expect(parseReais(text)).toBeNull();
  });
});

describe("scaleFor", () => {
  it.each([
    [[15000, 1000], { min: 0, max: 20000, step: 100 }],
    [[500], { min: 0, max: 1500, step: 10 }],
    [[50000], { min: 0, max: 75000, step: 100 }],
  ])("%j", (values, scale) => {
    expect(scaleFor(...values)).toEqual(scale);
  });
});
