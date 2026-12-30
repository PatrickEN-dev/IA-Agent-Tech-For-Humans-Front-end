import { parseDecision, parseSimulation } from "@/lib/credit/parse";
import { HttpError } from "@/lib/http";
import type { Decision, Simulation, SimulationRequest } from "@/types/api";
import { call, type CallContext } from "./api.service";

const decisionPath = (protocol: string) => `/decisions/${encodeURIComponent(protocol)}`;

function decisionFrom(body: unknown): Decision {
  const decision = parseDecision(body);
  if (!decision) throw new HttpError("invalid_response");
  return decision;
}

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

  /** Uma decisão já tomada, com as frases no idioma do pedido. */
  async getDecision(sessionId: string, protocol: string, context: CallContext): Promise<Decision> {
    return decisionFrom(await call(decisionPath(protocol), context, { sessionId }));
  },

  /** Manda uma recusa automática para uma pessoa. Devolve a mesma decisão, agora em análise. */
  async requestReview(
    sessionId: string,
    protocol: string,
    reason: string,
    context: CallContext
  ): Promise<Decision> {
    const path = `${decisionPath(protocol)}/review`;
    const body = reason ? { reason } : {};
    return decisionFrom(await call(path, context, { method: "POST", body, sessionId }));
  },
};
