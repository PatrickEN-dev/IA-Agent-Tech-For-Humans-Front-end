import { parseDecision, parseSimulation } from "@/lib/credit/parse";
import { HttpError } from "@/lib/http";
import type { Decision, Simulation, SimulationRequest } from "@/types/api";
import { call, type CallContext } from "./api.service";

/** Chamadas de crédito fora da conversa. Nenhuma delas é um turno: não criam mensagem. */
export const creditApi = {
  /** A mesma política da decisão real, sem gravar nada. */
  async simulate(
    sessionId: string,
    request: SimulationRequest,
    context: CallContext
  ): Promise<Simulation> {
    const path = "/credit/simulate";
    const simulation = parseSimulation(
      await call(path, context, { method: "POST", body: request, sessionId })
    );
    if (!simulation) throw new HttpError("invalid_response");
    return simulation;
  },

  /** Manda uma recusa automática para uma pessoa. Devolve a mesma decisão, agora em análise. */
  async requestReview(
    sessionId: string,
    protocol: string,
    reason: string,
    context: CallContext
  ): Promise<Decision> {
    const path = `/decisions/${encodeURIComponent(protocol)}/review`;
    const body = reason ? { reason } : {};
    const decision = parseDecision(await call(path, context, { method: "POST", body, sessionId }));
    if (!decision) throw new HttpError("invalid_response");
    return decision;
  },
};
