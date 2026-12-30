import { numberOrNull, textOrNull } from "@/lib/fields";
import type { TraceStep, TurnTrace } from "@/types/api";

const STATUSES: readonly TraceStep["status"][] = ["ok", "skipped", "rejected", "error"];

function readableStep(step: TraceStep | null): TraceStep | null {
  if (typeof step?.label !== "string") return null;
  return {
    ...step,
    detail: textOrNull(step.detail) ?? "",
    ms: numberOrNull(step.ms),
    // Um estado novo não tem nome nesta versão. O detalhe do passo já diz o que aconteceu.
    status: STATUSES.includes(step.status) ? step.status : "ok",
  };
}

/**
 * Um registro com tudo que o painel lê, ou `null`.
 *
 * lib/conversation/wire.ts só confere que ele tem um id. Aqui um registro pela metade some da tela
 * em vez de derrubar a conversa por causa de um detalhe de demonstração.
 */
export function readableTrace(trace: TurnTrace | null): TurnTrace | null {
  if (typeof trace?.total_ms !== "number" || typeof trace.llm?.calls !== "number") return null;
  if (!Array.isArray(trace.steps)) return null;
  const { calls, model, input_tokens, output_tokens, cost_usd } = trace.llm;
  const [input, output] = [numberOrNull(input_tokens), numberOrNull(output_tokens)];
  return {
    ...trace,
    policy_version: textOrNull(trace.policy_version),
    steps: trace.steps.map(readableStep).filter((step) => step !== null),
    llm: {
      calls,
      model: textOrNull(model),
      input_tokens: input ?? 0,
      output_tokens: output ?? 0,
      // A frase do custo cita os tokens. Sem saber quantos foram, ela não aparece.
      cost_usd: input === null || output === null ? 0 : (numberOrNull(cost_usd) ?? 0),
    },
  };
}
