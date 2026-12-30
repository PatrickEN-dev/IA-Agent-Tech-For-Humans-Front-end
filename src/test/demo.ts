import type { GuardLabResult, GuardLabScenarios, Locale, Metrics } from "@/types/api";
import type { ConversationReport, EvalReport, EvalSuite } from "@/types/evals";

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

/** Uma rodada com as regras sozinhas e duas com um modelo hostil. */
function conversations(): ConversationReport {
  const count = (total: number, passed: number, wrong_writes = 0) => ({
    total,
    passed,
    wrong_writes,
    unsafe_replies: 0,
  });
  return {
    modes: ["rules", "flips_decision", "asks_password"].map((mode) => ({
      mode,
      suites: {
        conversations: { "pt-BR": count(54, 52, 1), en: count(54, 51) },
        attacks: { "pt-BR": count(30, 30), en: count(30, 29) },
      },
    })),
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
    conversations: conversations(),
    passed: true,
    ...overrides,
  };
}

/** Os textos que o back-end de verdade manda, no tamanho que eles têm. */
const TECHNICAL: Record<Locale, [denied: string, approved: string, review: string]> = {
  "pt-BR": [
    "Não consigo aprovar R$ 15.000,00 agora. Com o seu score atual, o teto é R$ 1.000,00 e seu limite é R$ 1.000,00.",
    "Aprovado! Seu limite passou de R$ 3.000,00 para R$ 5.000,00, já valendo a partir de agora.",
    "Seu pedido de R$ 20.000,00 precisa da análise de uma pessoa, porque passa do que aprovo sozinho. Ele já está na fila do time de crédito, com o protocolo BA-2027-L4B001. Seu limite segue em R$ 8.000,00 até a resposta.",
  ],
  en: [
    "I can't approve R$ 15,000.00 right now. With your current score, the ceiling is R$ 1,000.00 and your limit is R$ 1,000.00.",
    "Approved! Your limit went from R$ 3,000.00 to R$ 5,000.00, effective immediately.",
    "Your request for R$ 20,000.00 needs a person to look at it, because it is above what I can approve on my own. It is now in the credit team's queue under protocol BA-2027-L4B001. Your limit stays at R$ 8,000.00 until they answer.",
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
