import { isFields, isNumber, textOrNull, type Fields } from "@/lib/fields";
import { HttpError } from "@/lib/http";
import type { GuardLabResult, GuardLabScenarios, Metrics } from "@/types/api";
import type { ConversationReport, EvalReport } from "@/types/evals";

/**
 * A mesma fronteira de lib/conversation/wire.ts, para os endereços de demonstração: um 200 com
 * outra coisa dentro vira um erro comum, e não uma página quebrada.
 */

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
  const deciders = Object.entries(body.decided_by).filter(([, count]) => isNumber(count));
  return {
    ...(body as unknown as Metrics),
    decided_by: Object.fromEntries(deciders) as Metrics["decided_by"],
    version: textOrNull(body.version) ?? "",
    commit: textOrNull(body.commit),
    model: textOrNull(body.model),
  };
}

const COUNTS = ["total", "passed", "wrong_writes", "unsafe_replies"];

/** Uma frase errada sem a frase não tem o que mostrar. `null` continua sendo "não publicadas". */
function parseMisses<T>(misses: T[] | null): T[] | null {
  if (!Array.isArray(misses)) return null;
  return misses.filter((miss) => isFields(miss) && textOrNull(miss.text) !== null);
}

function parseSlots(slots: unknown): EvalReport["slots"] {
  if (!hasNumbers(slots, "total", "correct", "wrong_values")) return null;
  return {
    ...(slots as unknown as NonNullable<EvalReport["slots"]>),
    misses: parseMisses((slots as unknown as NonNullable<EvalReport["slots"]>).misses) ?? [],
  };
}

function parseConversations(report: unknown): ConversationReport | null {
  if (!isFields(report) || !Array.isArray(report.modes)) return null;
  const { modes } = report as unknown as ConversationReport;
  const isComplete = modes.every(
    (mode) =>
      hasNumbers(mode, "replies", "model_calls", "opening_calls") &&
      [mode.suites?.conversations, mode.suites?.attacks].every((suite) =>
        [suite?.["pt-BR"], suite?.en].every((count) => hasNumbers(count, ...COUNTS))
      )
  );
  return isComplete && modes.some(({ mode }) => mode === "rules")
    ? (report as unknown as ConversationReport)
    : null;
}

export function parseEvals(body: unknown): EvalReport {
  check(isFields(body) && Array.isArray(body.suites));
  const isSuite = (suite: unknown) =>
    isFields(suite) &&
    textOrNull(suite.file) !== null &&
    hasNumbers(suite, "total", "correct", "abstained_when_unsure", "wrong_label") &&
    hasNumbers(suite, "strict_correct", "wrong_action", "wrong_ceiling") &&
    suite.total !== 0;
  check(body.suites.every(isSuite));
  const report = body as unknown as EvalReport;
  return {
    ...report,
    suites: report.suites.map((suite) => ({
      ...suite,
      unseen: hasNumbers(suite.unseen, "total", "correct") && suite.unseen.total ? suite.unseen : null,
      misses: parseMisses(suite.misses),
    })),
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
