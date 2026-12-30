import type { EvalReport, EvalSuite } from "@/types/evals";

/** Porcentagem com uma casa, como o script do back-end imprime. Só chega a 100 sem nenhum erro. */
export function percent(correct: number, total: number): number {
  const rounded = Math.round((correct * 1000) / total) / 10;
  return correct < total ? Math.min(rounded, 99.9) : rounded;
}

export interface LanguageResult {
  lang: EvalSuite["lang"];
  development: EvalSuite[];
  holdout: EvalSuite[];
}

/** Os conjuntos de cada idioma, com os dois papéis lado a lado. */
export function byLanguage(suites: EvalSuite[]): LanguageResult[] {
  return (["pt-BR", "en", "mixed"] as const)
    .map((lang) => {
      const own = suites.filter((suite) => suite.lang === lang);
      return {
        lang,
        development: own.filter((suite) => suite.role === "development"),
        holdout: own.filter((suite) => suite.role === "holdout"),
      };
    })
    .filter(({ development, holdout }) => development.length + holdout.length > 0);
}

/** Uma frase errada: o que era esperado e o que saiu (`null` se as regras não arriscaram nada). */
export interface Miss {
  text: string;
  expected: string;
  found: string | null;
}

const asText = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

export function publishedMisses({ suites, slots }: EvalReport): Miss[] {
  return [
    ...suites
      .flatMap((suite) => suite.misses ?? [])
      .map(({ text, expected, found }) => ({
        text,
        expected,
        found: found === "\u2014" || !found ? null : found,
      })),
    ...slots.misses.map(({ text, expected, found }) => ({
      text,
      expected: asText(expected),
      found: found === null || found === undefined ? null : asText(found),
    })),
  ];
}

/** Erros que o relatório conta sem mostrar a frase. */
export function withheldMisses(suites: EvalSuite[]): number {
  return suites
    .filter((suite) => suite.misses === null)
    .reduce((sum, { total, correct }) => sum + total - correct, 0);
}
