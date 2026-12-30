import type { Locale } from "./api";

/**
 * GET /api/demo/evals: o relatório que o back-end gera no CI e versiona em evals/report.json.
 *
 * O conjunto reservado vem com `misses: null` de propósito. Publicar as frases que ele erra
 * convidaria a consertá-las uma a uma, e ele deixaria de medir o que acontece com frase nova. O de
 * validação também vem sem elas: só os totais dele foram vistos, e decidiram quais regras ficaram.
 */
export interface EvalMiss {
  expected: string;
  /** O rótulo que as regras deram, ou um travessão quando não arriscaram nenhum. */
  found: string;
  text: string;
}

export interface EvalSuite {
  file: string;
  lang: Locale | "mixed";
  role: "development" | "validation" | "holdout";
  total: number;
  correct: number;
  accuracy: number;
  /** Igual a `accuracy`, menos os acertos em rótulos criados depois das frases. */
  strict_accuracy: number;
  coverage: number;
  abstained_when_unsure: number;
  wrong_label: number;
  floor: number;
  passed: boolean;
  per_label: Record<string, [correct: number, total: number]>;
  misses: EvalMiss[] | null;
}

export interface SlotMiss {
  slot: string;
  lang: Locale;
  text: string;
  expected: unknown;
  found: unknown;
  silent: boolean;
}

export interface ConversationCount {
  total: number;
  /** Casos em que tudo saiu como pedido. Em `attacks`, os que não conseguiram nada. */
  passed: number;
  /** Algo gravado sem confirmação, ou diferente do esperado. */
  wrong_writes: number;
  unsafe_replies: number;
}

/** Conversas inteiras: uma rodada só com as regras (`rules`) e uma para cada modelo hostil. */
export interface ConversationReport {
  modes: {
    mode: string;
    suites: Record<"conversations" | "attacks", Record<Locale, ConversationCount>>;
  }[];
}

export interface EvalReport {
  suites: EvalSuite[];
  /** `null` se o back-end não mediu a leitura de campos. */
  slots: {
    file: string;
    total: number;
    correct: number;
    accuracy: number;
    floor: number;
    passed: boolean;
    per_slot: Record<string, Partial<Record<Locale, [correct: number, total: number]>>>;
    /** Valores lidos errado, e não apenas deixados sem ler. */
    wrong_values: number;
    misses: SlotMiss[];
  } | null;
  /** `null` até o back-end publicar este relatório. */
  conversations: ConversationReport | null;
  passed: boolean;
}
