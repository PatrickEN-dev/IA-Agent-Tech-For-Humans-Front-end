import { textOrNull } from "@/lib/conversation/wire";
import { isFields, parseDecision } from "@/lib/credit/parse";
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
import { call, type CallContext } from "./api.service";

/** Chamadas das telas em que outra parte age: o analista, o dono dos dados, o agente de fora. */

type DossierRow = ReviewCase["dossier"][number];

/** Só as linhas que têm o que mostrar: um valor nulo derrubava a página inteira. */
function parseDossier(value: unknown): DossierRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is DossierRow =>
      isFields(row) && textOrNull(row.label) !== null && textOrNull(row.value) !== null
  );
}

function parseCase(value: unknown): ReviewCase | null {
  const decision = parseDecision(value);
  if (!decision || !isFields(value)) return null;
  return {
    ...decision,
    customer_name: textOrNull(value.customer_name) ?? "",
    dossier: parseDossier(value.dossier),
    authority: typeof value.authority === "number" ? value.authority : undefined,
  };
}

function isCall(value: unknown): value is AgentCall {
  return isFields(value) && textOrNull(value.tool) !== null && isDate(value.at);
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function parseAgentAccess(fields: unknown): AgentAccess {
  if (!isFields(fields)) throw new HttpError("invalid_response");
  return {
    token: textOrNull(fields.token) ?? undefined,
    url: textOrNull(fields.url) ?? "",
    scopes: Array.isArray(fields.scopes)
      ? fields.scopes.filter((scope): scope is AgentScope => scope === "read" || scope === "propose")
      : [],
    max_amount: typeof fields.max_amount === "number" ? fields.max_amount : null,
    expires_at: isDate(fields.expires_at) ? fields.expires_at : null,
    calls: Array.isArray(fields.calls) ? fields.calls.filter(isCall) : [],
  };
}

/** Devolve `null` em um 404: o servidor não oferece o recurso, ou a sessão já não existe. */
async function ifFound<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}

export const reviewApi = {
  /** Os casos em aberto na cópia deste visitante. */
  async listCases(sessionId: string, context: CallContext): Promise<ReviewCase[] | null> {
    const body = await ifFound(call("/review/cases", context, { sessionId }));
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
  exportData(sessionId: string, context: CallContext): Promise<unknown> {
    return ifFound(call("/me/data", context, { sessionId }));
  },

  async deleteData(sessionId: string, context: CallContext): Promise<void> {
    await call("/me", context, { method: "DELETE", sessionId });
  },

  async getAgentAccess(sessionId: string, context: CallContext): Promise<AgentAccess | null> {
    const body = await ifFound(call("/agent-access", context, { sessionId }));
    return body === null ? null : parseAgentAccess(body);
  },

  async createAgentAccess(
    sessionId: string,
    request: AgentAccessRequest,
    context: CallContext
  ): Promise<AgentAccess> {
    const body = { session_id: sessionId, ...request, locale: context.locale };
    const access = parseAgentAccess(
      await call("/agent-access", context, { method: "POST", body, sessionId })
    );
    // Sem token não há o que copiar, e a tela diria "acesso criado" para um acesso que não serve.
    if (!access.token || !access.expires_at) throw new HttpError("invalid_response");
    return access;
  },

  /** Um 404 vale como feito: o acesso que se queria encerrar já não existe. */
  async revokeAgentAccess(sessionId: string, context: CallContext): Promise<void> {
    await ifFound(call("/agent-access", context, { method: "DELETE", sessionId }));
  },
};
