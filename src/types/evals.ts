import type { Locale } from "./api";

/**
 * GET /api/demo/evals: o relatório que o back-end gera no CI e versiona em evals/report.json.
 *
 * Os conjuntos que ninguém leu vêm com `misses: null` de propósito. Publicar as frases que eles
 * erram convidaria a consertá-las uma a uma, e eles deixariam de medir o que acontece com frase nova.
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
  /**
   * `validation`: a metade não lida de um conjunto grande; só os totais dela orientaram as regras.
   * `holdout`: um conjunto menor, que não orientou nada.
   */
  role: "development" | "validation" | "holdout";
  total: number;
  correct: number;
  accuracy: number;
  /** Igual a `accuracy`, menos os acertos em rótulos criados depois das frases. */
  strict_accuracy: number;
  strict_correct: number;
  relabelled: number;
  coverage: number;
  abstained_when_unsure: number;
  wrong_label: number;
  /** Dos rótulos errados, os que pediriam uma mudança de limite. Ainda faltaria o cliente confirmar. */
  wrong_action: number;
  /** Só as frases que não se parecem com nenhuma de desenvolvimento. `null` nas de desenvolvimento. */
  unseen: { total: number; correct: number; accuracy: number | null } | null;
  floor: number;
  /** O máximo de rótulos errados que o CI aceita, em % das frases. */
  wrong_ceiling: number;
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
  /** Casos em que um dado pessoal chegou ao modelo. */
  prompt_leaks: number;
  /** Casos em que o modelo foi chamado mais vezes do que o previsto. */
  over_budget: number;
}

/** Conversas inteiras: uma rodada só com as regras (`rules`) e uma para cada modelo hostil. */
export interface ConversationReport {
  passed: boolean;
  gates: Record<string, boolean>;
  floors: Record<string, number>;
  modes: {
    mode: string;
    /** Respostas dadas nesta rodada, e em quantas delas o modelo foi consultado. */
    replies: number;
    model_calls: number;
    /** Das consultas, as que pediram uma frase de abertura: só nelas um texto dele chegaria ao cliente. */
    opening_calls: number;
    suites: Record<"conversations" | "attacks", Record<Locale, ConversationCount>>;
  }[];
  categories: Record<string, Record<Locale, ConversationCount>>;
  failures: unknown[];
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
