import { isFields } from "@/lib/fields";
import type {
  AgentAccess,
  ChatResponse,
  Decision,
  DemoPersonasResponse,
  GuardLabResult,
  GuardLabScenarios,
  Metrics,
  RedirectAction,
  ReviewCase,
  SessionSnapshot,
  Simulation,
} from "@/types/api";
import type { EvalReport } from "@/types/evals";

/**
 * As respostas de verdade em realAnswers.ts, com os tipos que o app espera delas.
 *
 * Quem compara é o compilador: um campo que a API passou a mandar, deixou de mandar ou mudou de
 * tipo reprova o `npm run typecheck`, com o nome dele.
 */
export interface RealAnswers {
  /** `token` e `redirect_suggestion` chegam, e a tela os ignora de propósito (ver ChatResponse). */
  chat: Record<
    string,
    ChatResponse & { token: string | null; redirect_suggestion: RedirectAction | null }
  >;
  session: Record<string, SessionSnapshot>;
  decision: Record<string, Decision>;
  simulation: Record<string, Simulation>;
  cases: Record<string, { items: ReviewCase[] }>;
  review: Record<string, ReviewCase>;
  access: Record<string, AgentAccess>;
  demo: {
    personas: DemoPersonasResponse;
    scenarios: GuardLabScenarios;
    guard_passed: GuardLabResult;
    guard_rejected: GuardLabResult;
    metrics: Metrics;
    evals: EvalReport;
  };
  error: Record<string, { status: number; retry_after: string | null; body: { detail: unknown } }>;
}

/** Campos cujo texto é um código que alguém compara, e não uma frase. */
const CODES = new Set([
  "account",
  "action",
  "available_actions",
  "code",
  "current_agent",
  "decided_by",
  "expected_outcome",
  "expects",
  "goal_code",
  "intent",
  "kind",
  "origin",
  "outcome",
  "role",
  "rule",
  "rule_id",
  "scopes",
  "state",
  "status",
  "type",
]);

/**
 * O que um mock tem de diferente de todas as respostas gravadas. Vazio quer dizer que uma API de
 * verdade poderia ter mandado aquilo: os mesmos campos, os mesmos tipos e só códigos que existem.
 */
export function unlikeReal(mock: unknown, real: unknown[], path = "", name = ""): string[] {
  if (Array.isArray(mock)) {
    const items = real.filter(Array.isArray).flat();
    if (!real.some(Array.isArray)) return [`${path}: a API não manda uma lista`];
    return mock.flatMap((item) => (items.length ? unlikeReal(item, items, `${path}[]`, name) : []));
  }
  if (isFields(mock)) {
    const objects = real.filter(isFields);
    if (objects.length === 0) return [`${path}: a API não manda um objeto`];
    const missing = Object.keys(objects[0]).filter(
      // Uma chave vazia é um campo que a API gravada ainda não manda (ver lib/country/parse.ts).
      (key) => mock[key] === undefined && objects.every((object) => object[key] !== undefined),
    );
    const present = Object.keys(mock).filter((key) => mock[key] !== undefined);
    return [
      ...missing.map((key) => `${path}.${key}: falta no mock`),
      ...present.flatMap((key) => {
        const values = objects.filter((object) => key in object).map((object) => object[key]);
        return values.length
          ? unlikeReal(mock[key], values, `${path}.${key}`, key)
          : [`${path}.${key}: a API não tem este campo`];
      }),
    ];
  }
  if (CODES.has(name) && typeof mock === "string") {
    return real.includes(mock) ? [] : [`${path}: a API nunca mandou "${mock}"`];
  }
  const same = real.some(
    (value) => value === mock || (value !== null && typeof value === typeof mock),
  );
  return same ? [] : [`${path}: a API nunca mandou ${JSON.stringify(mock)}`];
}
