import { HttpError } from "@/lib/http";
import type { GuardLabResult, GuardLabScenarios, Metrics } from "@/types/api";
import type { ConversationReport, EvalReport } from "@/types/evals";

/**
 * A mesma fronteira de lib/conversation/wire.ts, para os endereços de demonstração: um 200 com
 * outra coisa dentro vira um erro comum, e não uma página quebrada.
 */

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function check(valid: boolean): asserts valid {
  if (!valid) throw new HttpError("invalid_response");
}

/** Um número que falta apareceria na página como "NaN", que é pior do que não aparecer. */
function hasNumbers(value: unknown, ...names: string[]): value is Fields {
  return isFields(value) && names.every((name) => typeof value[name] === "number");
}

export function parseMetrics(body: unknown): Metrics {
  check(hasNumbers(body, "window", "turns", "p50_ms", "p95_ms", "llm_calls", "llm_cost_usd", "uptime_s"));
  check(isFields(body.decided_by) && hasNumbers(body.guard, "passed", "rejected"));
  return body as unknown as Metrics;
}

function parseSlots(slots: unknown): EvalReport["slots"] {
  if (!hasNumbers(slots, "total", "correct", "wrong_values")) return null;
  return {
    ...(slots as unknown as NonNullable<EvalReport["slots"]>),
    misses: Array.isArray(slots.misses) ? slots.misses : [],
  };
}

function parseConversations(report: unknown): ConversationReport | null {
  if (!isFields(report) || !Array.isArray(report.modes)) return null;
  const { modes } = report as unknown as ConversationReport;
  const isComplete = modes.every((mode) =>
    [mode?.suites?.conversations, mode?.suites?.attacks].every((suite) =>
      [suite?.["pt-BR"], suite?.en].every((count) =>
        hasNumbers(count, "total", "passed", "wrong_writes", "unsafe_replies")
      )
    )
  );
  return isComplete && modes.some(({ mode }) => mode === "rules") ? { modes } : null;
}

export function parseEvals(body: unknown): EvalReport {
  check(isFields(body) && Array.isArray(body.suites));
  const isSuite = (suite: unknown) =>
    hasNumbers(suite, "total", "correct", "accuracy", "strict_accuracy", "wrong_label", "abstained_when_unsure") &&
    suite.total !== 0;
  check(body.suites.every(isSuite));
  return {
    ...(body as unknown as EvalReport),
    slots: parseSlots(body.slots),
    conversations: parseConversations(body.conversations),
  };
}

export function parseScenarios(body: unknown): GuardLabScenarios["scenarios"] {
  check(isFields(body) && Array.isArray(body.scenarios));
  return body.scenarios.filter(
    (item) => isFields(item) && typeof item.id === "string" && typeof item.technical === "string"
  );
}

export function parseGuardResult(body: unknown): GuardLabResult {
  check(isFields(body) && typeof body.delivered === "string" && isFields(body.verdict));
  const { status, violations } = body.verdict;
  check(status === "passed" || status === "rejected");
  return {
    delivered: body.delivered,
    verdict: {
      status,
      violations: (Array.isArray(violations) ? violations : [])
        .filter((item) => isFields(item) && typeof item.rule === "string")
        .map((item) => ({ rule: item.rule, excerpt: String(item.excerpt ?? "") })),
    },
  };
}
