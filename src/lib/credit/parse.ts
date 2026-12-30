import type {
  Counterfactual,
  CreditOutcome,
  Decision,
  DecisionFactor,
  DecisionOutcome,
  ProposedAction,
  Simulation,
} from "@/types/api";

/**
 * Confere uma proposta, uma decisão ou uma simulação antes de ela virar card.
 *
 * O texto da resposta já conta o que aconteceu. O card só entra se os números dele existem: um
 * "R$ NaN" em um comprovante de crédito é pior do que não ter comprovante.
 */

type Fields = Record<string, unknown>;

const KINDS: readonly Decision["kind"][] = ["limit_increase", "limit_decrease", "interview"];
const CREDIT_OUTCOMES: readonly CreditOutcome[] = [
  "approved",
  "already_covered",
  "pending_review",
  "denied",
];
const OUTCOMES: readonly DecisionOutcome[] = [...CREDIT_OUTCOMES, "scored", "recorded_only"];
const ACTION_TYPES: readonly ProposedAction["type"][] = [
  "limit_increase",
  "limit_decrease",
  "profile_update",
];
const EXPECTED_OUTCOMES = ["approved", "pending_review", "denied"] as const;
const REQUIRED_NUMBERS = ["limit_before", "limit_after", "score_before", "score_after", "ceiling"];

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function numberOrNull(value: unknown): number | null {
  return isNumber(value) ? value : null;
}

function textOrEmpty(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Os itens de uma lista que têm a frase a mostrar. Uma lista ausente vale como vazia. */
function itemsWith<T>(value: unknown, text: keyof T & string): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is T => isFields(item) && typeof item[text] === "string");
}

function parseFactors(value: unknown): DecisionFactor[] {
  return itemsWith<DecisionFactor>(value, "label").filter(
    (factor) => isNumber(factor.points) && isNumber(factor.max_points)
  );
}

function parseCounterfactuals(value: unknown): Counterfactual[] {
  // Sem dizer se é alcançável, a frase não pode ser oferecida como caminho.
  return itemsWith<Counterfactual>(value, "text").map((item) => ({
    ...item,
    reachable: item.reachable === true,
  }));
}

/** Sem card, a pergunta continua no texto e um "sim" escrito ainda responde a ela. */
export function parseProposedAction(value: unknown): ProposedAction | null {
  if (!isFields(value) || typeof value.id !== "string" || !value.id) return null;
  const type = ACTION_TYPES.find((known) => known === value.type);
  const proposed = numberOrNull(value.proposed);
  // Ninguém pode confirmar uma mudança de limite sem ler o valor dela.
  if (!type || (type !== "profile_update" && proposed === null)) return null;

  return {
    id: value.id,
    type,
    current: numberOrNull(value.current),
    proposed,
    expected_outcome: EXPECTED_OUTCOMES.find((known) => known === value.expected_outcome) ?? null,
    expires_at: textOrEmpty(value.expires_at),
    origin: value.origin === "external_agent" ? "external_agent" : "chat",
  };
}

export function parseDecision(value: unknown): Decision | null {
  if (!isFields(value) || typeof value.protocol !== "string" || !value.protocol) return null;
  const known =
    KINDS.some((kind) => kind === value.kind) &&
    OUTCOMES.some((outcome) => outcome === value.outcome) &&
    REQUIRED_NUMBERS.every((name) => isNumber(value[name]));
  if (!known) return null;

  return {
    ...(value as unknown as Decision),
    requested: numberOrNull(value.requested),
    review_limit: numberOrNull(value.review_limit),
    policy_version: textOrEmpty(value.policy_version),
    rule_id: textOrEmpty(value.rule_id),
    reasons: itemsWith<Decision["reasons"][number]>(value.reasons, "text"),
    factors: parseFactors(value.factors),
    counterfactuals: parseCounterfactuals(value.counterfactuals),
    can_request_review: value.can_request_review === true,
  };
}

export function parseSimulation(value: unknown): Simulation | null {
  if (!isFields(value) || !isFields(value.best_case)) return null;
  const numbers = [
    value.score_now,
    value.score_after,
    value.ceiling_now,
    value.ceiling_after,
    value.best_case.score,
    value.best_case.ceiling,
  ];
  if (!numbers.every(isNumber)) return null;

  const outcome = CREDIT_OUTCOMES.find((known) => known === value.outcome) ?? null;
  return {
    ...(value as unknown as Simulation),
    outcome,
    current_limit: numberOrNull(value.current_limit),
    review_limit: numberOrNull(value.review_limit),
    factors: parseFactors(value.factors),
    counterfactuals: parseCounterfactuals(value.counterfactuals),
  };
}
