import type { Locale } from "./api";

/**
 * GET /api/demo/evals: o relatório que o back-end gera no CI e versiona em evals/report.json.
 *
 * O conjunto reservado vem com `misses: null` de propósito. Publicar as frases que ele erra
 * convidaria a consertá-las uma a uma, e ele deixaria de medir o que acontece com frase nova.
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
  role: "development" | "holdout";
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

export interface EvalReport {
  suites: EvalSuite[];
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
  };
  passed: boolean;
}
