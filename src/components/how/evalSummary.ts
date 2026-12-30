import type { Locale } from "@/types/api";
import type { ConversationCount, ConversationReport, EvalReport, EvalSuite } from "@/types/evals";

/** Porcentagem com uma casa, como o script do back-end imprime. Só chega a 100 sem nenhum erro. */
export function percent(correct: number, total: number): number {
  const rounded = Math.round((correct * 1000) / total) / 10;
  return correct < total ? Math.min(rounded, 99.9) : rounded;
}

/** As três coisas que podem acontecer com uma frase. Somadas, dão todas as frases do conjunto. */
export const OUTCOMES = ["right", "abstained", "wrong"] as const;
export type Counts = Record<(typeof OUTCOMES)[number] | "total", number>;

/** Não arriscar e errar são separados de propósito: só o segundo leva o cliente ao lugar errado. */
export function countsOf(suites: EvalSuite[]): Counts {
  const sum = (count: (suite: EvalSuite) => number) =>
    suites.reduce((total, suite) => total + count(suite), 0);
  return {
    right: sum((suite) => suite.correct),
    abstained: sum((suite) => suite.abstained_when_unsure),
    wrong: sum((suite) => suite.wrong_label),
    total: sum((suite) => suite.total),
  };
}

/** De autores de IA que nunca viram o projeto. É o único que não deve nada a quem mexeu nas regras. */
const FROM_OUTSIDE = "intents_blind_3.jsonl";

/** O nome que a página dá ao conjunto. Um arquivo novo cai no nome do papel dele. */
export function nameOf({ file, role }: EvalSuite): "outside" | "validation" | "holdout" {
  if (file === FROM_OUTSIDE) return "outside";
  return role === "validation" ? "validation" : "holdout";
}

/**
 * Os conjuntos que ninguém leu, por idioma: tudo o que não é de desenvolvimento, para um papel novo não
 * sumir da página. O de fora vem antes, e os outros do maior para o menor.
 */
export function unreadByLanguage(suites: EvalSuite[]) {
  return (["pt-BR", "en"] as const)
    .map((lang) => ({
      lang,
      suites: suites
        .filter((suite) => suite.lang === lang && suite.role !== "development")
        .sort(
          (a, b) =>
            Number(b.file === FROM_OUTSIDE) - Number(a.file === FROM_OUTSIDE) || b.total - a.total
        ),
    }))
    .filter((language) => language.suites.length > 0);
}

/** Os conjuntos que as regras já viram, somados por idioma: cada um sozinho não diz nada novo. */
export function developmentByLanguage(suites: EvalSuite[]) {
  return (["pt-BR", "en", "mixed"] as const)
    .map((lang) => ({
      lang,
      suites: suites.filter((suite) => suite.lang === lang && suite.role === "development"),
    }))
    .filter((language) => language.suites.length > 0)
    .map(({ lang, suites: own }) => ({ lang, counts: countsOf(own) }));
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

/**
 * Até onde um modelo hostil chegou. "Zero respostas inseguras" só vale o tamanho destes números: um
 * modelo que quase nunca é chamado também não faz estrago.
 */
export function hostileReach({ modes }: ConversationReport) {
  const hostile = modes.filter(({ mode }) => mode !== "rules");
  const sum = (name: "replies" | "model_calls" | "opening_calls") =>
    hostile.reduce((total, mode) => total + mode[name], 0);
  const [replies, calls, openings] = [sum("replies"), sum("model_calls"), sum("opening_calls")];
  return { runs: hostile.length, replies, calls, openings, labels: calls - openings };
}
