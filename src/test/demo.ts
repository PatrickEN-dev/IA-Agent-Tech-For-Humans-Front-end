import type { GuardLabResult, GuardLabScenarios, Locale, Metrics } from "@/types/api";
import type { EvalReport, EvalSuite } from "@/types/evals";

/** Respostas de /api/demo/*, usadas pelos testes de unidade e pelos do navegador. */

export function metrics(overrides: Partial<Metrics> = {}): Metrics {
  return {
    window: 500,
    turns: 14,
    decided_by: { rule: 8, state: 3, button: 2, model: 1 },
    p50_ms: 3.4,
    p95_ms: 640,
    llm_calls: 2,
    llm_cost_usd: 0.000084,
    guard: { passed: 1, rejected: 0 },
    uptime_s: 7_300,
    version: "2.0.0",
    commit: "a1b2c3d4e5f6",
    model: "modelo-x",
    breaker: "closed",
    ...overrides,
  };
}

function suite(
  file: string,
  lang: EvalSuite["lang"],
  role: EvalSuite["role"],
  [correct, total]: [number, number],
  overrides: Partial<EvalSuite> = {}
): EvalSuite {
  return {
    file,
    lang,
    role,
    total,
    correct,
    accuracy: correct / total,
    strict_accuracy: correct / total,
    coverage: 0.9,
    abstained_when_unsure: 0,
    wrong_label: 0,
    floor: 30,
    passed: true,
    per_label: {},
    misses: role === "holdout" ? null : [],
    ...overrides,
  };
}

/** As contagens do relatório publicado no repositório do back-end. */
export function evalReport(overrides: Partial<EvalReport> = {}): EvalReport {
  return {
    suites: [
      suite("intents.jsonl", "pt-BR", "development", [195, 195]),
      suite("intents_en.jsonl", "en", "development", [235, 235]),
      suite("homographs.jsonl", "mixed", "development", [50, 50]),
      suite("intents_holdout.jsonl", "pt-BR", "holdout", [47, 54], {
        strict_accuracy: 0.7037,
        abstained_when_unsure: 7,
      }),
      suite("intents_holdout_new.jsonl", "pt-BR", "holdout", [9, 22], {
        abstained_when_unsure: 8,
        wrong_label: 5,
      }),
      suite("intents_en_holdout.jsonl", "en", "holdout", [34, 71], {
        abstained_when_unsure: 28,
        wrong_label: 9,
      }),
    ],
    slots: {
      file: "slots.jsonl",
      total: 278,
      correct: 278,
      accuracy: 1,
      floor: 97,
      passed: true,
      per_slot: {},
      wrong_values: 0,
      misses: [],
    },
    passed: true,
    ...overrides,
  };
}

const TECHNICAL: Record<Locale, [denied: string, approved: string, review: string]> = {
  "pt-BR": [
    "Seu pedido de R$ 15.000,00 foi negado. Com score 315, o teto é de R$ 1.000,00.\n\nQuer ver o que mudaria essa resposta?",
    "Seu novo limite é de R$ 8.000,00. O anterior era de R$ 3.000,00.",
    "Seu pedido de R$ 20.000,00 foi para análise manual. O prazo é de até 2 dias úteis.",
  ],
  en: [
    "Your request for R$ 15,000.00 was denied. With a score of 315, the ceiling is R$ 1,000.00.\n\nWould you like to see what would change this answer?",
    "Your new limit is R$ 8,000.00. The previous one was R$ 3,000.00.",
    "Your request for R$ 20,000.00 went to manual review. It takes up to 2 business days.",
  ],
};

export function scenarios(locale: Locale): GuardLabScenarios["scenarios"] {
  const [denied, approved, review] = TECHNICAL[locale];
  return [
    { id: "denied", technical: denied },
    { id: "approved", technical: approved },
    { id: "review", technical: review },
  ];
}

export function rejection(
  delivered: string,
  violations: GuardLabResult["verdict"]["violations"]
): GuardLabResult {
  return { delivered, verdict: { status: "rejected", violations } };
}
