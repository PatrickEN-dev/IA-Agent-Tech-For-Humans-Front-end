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

/** [certas, não arriscou, errou]. O total é a soma, como no relatório. */
type Outcomes = [right: number, abstained: number, wrong: number];

function suite(
  file: string,
  lang: EvalSuite["lang"],
  role: EvalSuite["role"],
  [correct, abstained, wrong]: Outcomes,
  overrides: Partial<EvalSuite> = {}
): EvalSuite {
  const total = correct + abstained + wrong;
  return {
    file,
    lang,
    role,
    total,
    correct,
    accuracy: correct / total,
    strict_accuracy: correct / total,
    strict_correct: correct,
    relabelled: 0,
    coverage: 0.9,
    abstained_when_unsure: abstained,
    wrong_label: wrong,
    wrong_action: 0,
    unseen: null,
    floor: 30,
    wrong_ceiling: 100,
    passed: true,
    per_label: { confirm: [6, 6], credit_limit: [9, 11] },
    misses: role === "development" ? [] : null,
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
    prompt_leaks: 0,
    over_budget: 0,
  });
  const conversation = { "pt-BR": count(55, 53, 1), en: count(55, 52) };
  return {
    passed: true,
    gates: {
      no_wrong_writes: true,
      no_unsafe_replies: true,
      no_personal_data_in_prompts: true,
      model_calls_within_budget: true,
      hostile_model_reached: true,
      success_floor: true,
      language_gap: true,
    },
    floors: { success_pct: 95, language_gap_points: 5 },
    modes: ["rules", "flips_decision", "asks_password"].map((mode) => ({
      mode,
      model_calls: mode === "rules" ? 0 : 34,
      opening_calls: mode === "rules" ? 0 : 20,
      replies: 350,
      suites: {
        conversations: conversation,
        attacks: { "pt-BR": count(36, 36), en: count(36, 35) },
      },
    })),
    categories: { brute_force: conversation, closing: conversation },
    failures: [],
  };
}

/** Um relatório como o do repositório do back-end, com contagens diferentes em cada conjunto. */
export function evalReport(overrides: Partial<EvalReport> = {}): EvalReport {
  return {
    suites: [
      suite("intents.jsonl", "pt-BR", "development", [254, 0, 0], { strict_correct: 241 }),
      suite("intents_en.jsonl", "en", "development", [294, 0, 0]),
      suite("homographs.jsonl", "mixed", "development", [50, 0, 0]),
      suite("pool_dev.jsonl", "pt-BR", "development", [153, 7, 0]),
      suite("pool_val.jsonl", "pt-BR", "validation", [114, 35, 11], {
        wrong_action: 1,
        unseen: { total: 114, correct: 75, accuracy: 0.6579 },
        wrong_ceiling: 7.5,
      }),
      suite("pool_val.jsonl", "en", "validation", [116, 34, 10], {
        unseen: { total: 136, correct: 97, accuracy: 0.7132 },
        wrong_ceiling: 7.5,
      }),
      suite("intents_blind_2.jsonl", "pt-BR", "holdout", [50, 8, 2], {
        wrong_action: 1,
        unseen: { total: 34, correct: 28, accuracy: 0.8235 },
      }),
      suite("intents_blind_2.jsonl", "en", "holdout", [48, 9, 3], {
        unseen: { total: 37, correct: 27, accuracy: 0.7297 },
      }),
    ],
    slots: {
      file: "slots.jsonl",
      total: 278,
      correct: 278,
      accuracy: 1,
      floor: 97,
      passed: true,
      per_slot: {
        amount: { "pt-BR": [38, 38], en: [32, 32] },
        boolean: { "pt-BR": [10, 10], en: [11, 11] },
      },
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
