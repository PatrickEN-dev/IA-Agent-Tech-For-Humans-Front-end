import { HttpError } from "@/lib/http";
import type { GuardLabResult, GuardLabScenarios, Metrics } from "@/types/api";
import type { EvalReport } from "@/types/evals";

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

const NUMBERS = ["window", "turns", "p50_ms", "p95_ms", "llm_calls", "llm_cost_usd", "uptime_s"];

export function parseMetrics(body: unknown): Metrics {
  check(isFields(body) && isFields(body.decided_by) && isFields(body.guard));
  check(NUMBERS.every((name) => typeof body[name] === "number"));
  return body as unknown as Metrics;
}

export function parseEvals(body: unknown): EvalReport {
  check(isFields(body) && Array.isArray(body.suites) && isFields(body.slots));
  check(body.suites.every((suite) => isFields(suite) && Number(suite.total) > 0));
  return {
    ...(body as unknown as EvalReport),
    slots: {
      ...(body.slots as EvalReport["slots"]),
      misses: Array.isArray(body.slots.misses) ? body.slots.misses : [],
    },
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
