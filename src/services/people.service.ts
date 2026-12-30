import { isFields, objectOrNull, textOrNull } from "@/lib/conversation/wire";
import { parseDecision } from "@/lib/credit/parse";
import { HttpError } from "@/lib/http";
import type {
  AgentAccess,
  AgentAccessRequest,
  AgentCall,
  AgentScope,
  ReviewCase,
  ReviewCaseRequest,
  ReviewErrorCode,
} from "@/types/api";
import { call, isGone, type CallContext } from "./api.service";

/** Chamadas das telas em que outra parte age: o analista, o dono dos dados, o agente de fora. */

function parseCase(value: unknown): ReviewCase | null {
  const decision = parseDecision(value);
  if (!decision || !isFields(value)) return null;
  return {
    ...decision,
    customer_name: textOrNull(value.customer_name) ?? "",
    // Um caso sem dossiê ainda se decide.
    dossier: Array.isArray(value.dossier) ? value.dossier : [],
    authority: typeof value.authority === "number" ? value.authority : undefined,
  };
}

function parseAgentAccess(body: unknown): AgentAccess {
  const fields = isFields(body) ? body : {};
  return {
    token: textOrNull(fields.token) ?? undefined,
    url: textOrNull(fields.url) ?? "",
    scopes: Array.isArray(fields.scopes)
      ? fields.scopes.filter((scope): scope is AgentScope => scope === "read" || scope === "propose")
      : [],
    max_amount: typeof fields.max_amount === "number" ? fields.max_amount : null,
    expires_at: textOrNull(fields.expires_at),
    calls: Array.isArray(fields.calls)
      ? fields.calls
          .map((item) => objectOrNull<AgentCall>(item, "tool"))
          .filter((item) => item !== null)
      : [],
  };
}

/** Devolve `null` quando o servidor não oferece o recurso. O resto das falhas é erro. */
async function ifOffered<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (isGone(error)) return null;
    throw error;
  }
}

export const reviewApi = {
  /** Os casos em aberto na cópia deste visitante. `null` fora do modo demo. */
  async listCases(sessionId: string, context: CallContext): Promise<ReviewCase[] | null> {
    const body = await ifOffered(call("/review/cases", context, { sessionId }));
    if (body === null) return null;
    if (!isFields(body) || !Array.isArray(body.items)) throw new HttpError("invalid_response");
    return body.items.map(parseCase).filter((item) => item !== null);
  },

  async decide(
    sessionId: string,
    protocol: string,
    request: ReviewCaseRequest,
    context: CallContext
  ): Promise<ReviewCase> {
    const path = `/review/cases/${encodeURIComponent(protocol)}`;
    const body = await call(path, context, { method: "POST", body: request, sessionId });
    const decided = parseCase(body);
    if (!decided) throw new HttpError("invalid_response");
    return decided;
  },
};

/** O motivo de um 409 da análise, ou `null` se a falha foi outra. */
export function reviewErrorCode(error: unknown): ReviewErrorCode | null {
  if (!(error instanceof HttpError) || error.status !== 409) return null;
  const { detail } = error;
  const code = detail && typeof detail === "object" && !Array.isArray(detail) ? detail.code : null;
  return code === "already_decided" || code === "above_authority" ? code : null;
}

export const accountApi = {
  /** Tudo o que o banco guarda desta conta, como o servidor mandou. */
  exportData(sessionId: string, context: CallContext): Promise<unknown | null> {
    return ifOffered(call("/me/data", context, { sessionId }));
  },

  async deleteData(sessionId: string, context: CallContext): Promise<void> {
    await call("/me", context, { method: "DELETE", sessionId });
  },

  /** `null` quando o servidor não oferece acesso a agentes. */
  async getAgentAccess(sessionId: string, context: CallContext): Promise<AgentAccess | null> {
    const body = await ifOffered(call("/agent-access", context, { sessionId }));
    return body === null ? null : parseAgentAccess(body);
  },

  async createAgentAccess(
    sessionId: string,
    request: AgentAccessRequest,
    context: CallContext
  ): Promise<AgentAccess> {
    const body = { session_id: sessionId, ...request, locale: context.locale };
    return parseAgentAccess(
      await call("/agent-access", context, { method: "POST", body, sessionId })
    );
  },

  async revokeAgentAccess(sessionId: string, context: CallContext): Promise<void> {
    await call("/agent-access", context, { method: "DELETE", sessionId });
  },
};
