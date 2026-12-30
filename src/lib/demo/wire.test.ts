import { describe, expect, it } from "vitest";
import { evalReport, metrics, rejection } from "@/test/demo";
import { parseEvals, parseGuardResult, parseMetrics, parseScenarios } from "./wire";

describe("respostas de demonstração", () => {
  it("uma resposta completa passa como veio", () => {
    expect(parseMetrics(metrics())).toEqual(metrics());
    expect(parseEvals(evalReport())).toEqual(evalReport());
    const result = rejection("ok", [{ rule: "link", excerpt: "http" }]);
    expect(parseGuardResult(result)).toEqual(result);
  });

  it.each([
    ["métricas", parseMetrics],
    ["testes", parseEvals],
    ["cenários", parseScenarios],
    ["veredito", parseGuardResult],
  ])("um 200 com outra coisa dentro vira erro: %s", (_, parse) => {
    for (const body of [null, "<html>", [], {}, { verdict: {}, delivered: "x" }]) {
      expect(() => parse(body)).toThrow("invalid_response");
    }
  });

  it("um número que falta vira erro, e nunca NaN na página", () => {
    expect(() => parseMetrics({ ...metrics(), guard: {} })).toThrow("invalid_response");
    const [first, ...others] = evalReport().suites;
    const suites = [{ ...first, correct: undefined }, ...others];
    expect(() => parseEvals({ ...evalReport(), suites })).toThrow("invalid_response");
  });

  it.each([
    ["ausente", undefined],
    ["vazio", {}],
    ["sem a rodada das regras", { modes: [] }],
    ["com uma rodada nula", { modes: [null] }],
    ["sem um idioma", { modes: [{ mode: "rules", suites: { conversations: {}, attacks: {} } }] }],
  ])("um relatório de conversas %s não derruba o resto", (_, conversations) => {
    const report = parseEvals({ ...evalReport(), conversations, slots: undefined });
    expect(report).toEqual(evalReport({ conversations: null, slots: null }));
  });

  it("um cenário sem texto é ignorado, e uma violação sem trecho não vira 'undefined'", () => {
    expect(parseScenarios({ scenarios: [{ id: "denied" }, { id: "review", technical: "x" }] })).toEqual([
      { id: "review", technical: "x" },
    ]);
    const { verdict } = parseGuardResult({
      delivered: "x",
      verdict: { status: "rejected", violations: [{ rule: "length" }] },
    });
    expect(verdict.violations).toEqual([{ rule: "length", excerpt: "" }]);
  });
});
