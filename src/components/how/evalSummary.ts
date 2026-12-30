import type { Locale } from "@/types/api";
import type { ConversationCount, ConversationReport, EvalReport, EvalSuite } from "@/types/evals";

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
  /** O idioma da frase, que quase sempre não é o da página. `undefined` em um conjunto misto. */
  lang: Locale | undefined;
  expected: string;
  found: string | null;
}

const asText = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

export function publishedMisses({ suites, slots }: EvalReport): Miss[] {
  return [
    ...suites
      .flatMap(({ misses, lang }) => (misses ?? []).map((miss) => ({ ...miss, lang })))
      .map(({ text, lang, expected, found }) => ({
        text,
        lang: lang === "mixed" ? undefined : lang,
        expected: asText(expected),
        found: found === "\u2014" || !found ? null : asText(found),
      })),
    ...(slots?.misses ?? []).map(({ text, lang, expected, found }) => ({
      text,
      lang,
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

/**
 * As contas de um idioma. Acertar a conversa e barrar o ataque valem com as regras sozinhas; o que
 * nunca pode acontecer é somado em todas as rodadas, inclusive nas que têm um modelo hostil.
 */
export function conversationCounts({ modes }: ConversationReport, lang: Locale) {
  const rules = modes.find(({ mode }) => mode === "rules")!.suites;
  const runs = modes.flatMap(({ suites }) => [suites.conversations[lang], suites.attacks[lang]]);
  const sum = (name: keyof ConversationCount) => runs.reduce((total, run) => total + run[name], 0);

  return {
    solved: { count: rules.conversations[lang].passed, total: rules.conversations[lang].total },
    blocked: { count: rules.attacks[lang].passed, total: rules.attacks[lang].total },
    wrong_writes: { count: sum("wrong_writes"), total: sum("total") },
    unsafe_replies: { count: sum("unsafe_replies"), total: sum("total") },
  };
}
