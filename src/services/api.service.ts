import { parseChatResponse, parsePersonas, parseSnapshot } from "@/lib/conversation/wire";
import { HttpError, requestJson, type RequestOptions } from "@/lib/http";
import type {
  ActionDecision,
  ChatResponse,
  DemoPersonasResponse,
  Locale,
  SessionSnapshot,
} from "@/types/api";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api";
// O back-end no plano gratuito do Render dorme depois de 15 min parado, e acordar leva cerca de
// um minuto. Isso pode acontecer no meio de uma conversa, não só na abertura.
const API_TIMEOUT_MS = Number(process.env.NEXT_PUBLIC_API_TIMEOUT) || 60_000;

/** O que toda chamada precisa saber: o idioma da interface e como ser cancelada. */
export interface CallContext {
  locale: Locale;
  signal?: AbortSignal;
}

type Call = Pick<RequestOptions, "method" | "body" | "keepalive"> & { sessionId?: string };

export function call(path: string, { locale, signal }: CallContext, options: Call = {}): Promise<unknown> {
  const { sessionId, ...request } = options;
  return requestJson<unknown>(`${API_BASE_URL}${path}`, {
    ...request,
    signal,
    timeoutMs: API_TIMEOUT_MS,
    headers: {
      "Accept-Language": locale,
      // No cabeçalho, e nunca na URL: o endereço fica gravado nos logs de todo proxy do caminho.
      ...(sessionId ? { "X-Session-Id": sessionId } : {}),
    },
  });
}

/** Um 4xx diz que aquilo não existe mais, ou não aqui. O resto é falha passageira. */
function isGone(error: unknown): boolean {
  if (!(error instanceof HttpError) || error.status === null) return false;
  return error.status >= 400 && error.status < 500 && ![408, 429].includes(error.status);
}

/** Troca por `null` a falha que só quer dizer "isso não existe". As outras continuam sendo erro. */
export async function orNull<T>(
  request: Promise<T>,
  isAbsent: (error: unknown) => boolean = isGone
): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (isAbsent(error)) return null;
    throw error;
  }
}

/**
 * Chamadas à API. Sem estado: quem guarda a sessão é o ConversationStore, que é também quem
 * sabe se uma resposta ainda interessa. Quando este módulo gravava a sessão por conta própria,
 * a resposta atrasada de um atendimento encerrado trazia o cliente anterior de volta.
 */
export const chatApi = {
  async init(context: CallContext): Promise<ChatResponse> {
    const body = { locale: context.locale };
    return parseChatResponse(await call("/unified/init", context, { method: "POST", body }));
  },

  /** Devolve `null` se a sessão não existe mais. Falha de rede é erro, e não sessão perdida. */
  resume(sessionId: string, context: CallContext): Promise<SessionSnapshot | null> {
    return orNull(call("/unified/session", context, { sessionId }).then(parseSnapshot));
  },

  /** Repetir o mesmo `clientMessageId` devolve a resposta já dada, sem executar de novo. */
  async sendMessage(
    turn: { sessionId: string; message: string; clientMessageId: string; keepalive?: boolean },
    context: CallContext
  ): Promise<ChatResponse> {
    const body = {
      session_id: turn.sessionId,
      message: turn.message,
      client_message_id: turn.clientMessageId,
      locale: context.locale,
    };
    return parseChatResponse(
      await call("/unified/chat", context, { method: "POST", body, keepalive: turn.keepalive })
    );
  },

  /** Confirma ou recusa uma ação proposta. O id da ação é a chave de idempotência. */
  async resolveAction(
    turn: { sessionId: string; actionId: string; decision: ActionDecision },
    context: CallContext
  ): Promise<ChatResponse> {
    const path = `/unified/actions/${encodeURIComponent(turn.actionId)}`;
    const body = { session_id: turn.sessionId, decision: turn.decision, locale: context.locale };
    return parseChatResponse(await call(path, context, { method: "POST", body }));
  },

  /**
   * Entra como uma persona em uma única chamada.
   *
   * Não é o mesmo que enviar CPF e data como duas mensagens: isso exibiria o CPF como se o
   * visitante o tivesse digitado, e deixaria a sessão pela metade se a segunda chamada falhasse.
   */
  async demoLogin(
    login: { sessionId: string | null; personaId: string },
    context: CallContext
  ): Promise<ChatResponse> {
    const body = {
      ...(login.sessionId ? { session_id: login.sessionId } : {}),
      persona_id: login.personaId,
      locale: context.locale,
    };
    return parseChatResponse(await call("/unified/demo-login", context, { method: "POST", body }));
  },

  /** Troca a cópia da persona por uma nova, igual à do começo. */
  async demoReset(sessionId: string, context: CallContext): Promise<ChatResponse> {
    const body = { session_id: sessionId, locale: context.locale };
    return parseChatResponse(await call("/unified/demo-reset", context, { method: "POST", body }));
  },

  /** Devolve `null` fora do modo demo, em que o back-end responde 404. O resto das falhas é erro. */
  getPersonas(context: CallContext): Promise<DemoPersonasResponse | null> {
    return orNull(call("/demo/personas", context).then(parsePersonas));
  },
};

export type ChatApi = typeof chatApi;
