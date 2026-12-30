import type { TraceStep, TurnTrace } from "@/types/api";

const STATUSES: readonly TraceStep["status"][] = ["ok", "skipped", "rejected", "error"];

function readableStep(step: TraceStep | null): TraceStep | null {
  if (typeof step?.label !== "string") return null;
  return {
    ...step,
    ms: typeof step.ms === "number" ? step.ms : null,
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
  return { ...trace, steps: trace.steps.map(readableStep).filter((step) => step !== null) };
}
