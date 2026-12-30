import en from "../../../messages/en.json";
import ptBR from "../../../messages/pt-BR.json";
import { BodyTooLargeError, readBody } from "./body";
import { requestHeaders, responseHeaders } from "./headers";
import { UPSTREAM_TIMEOUT_MS } from "./timeouts";

/**
 * O caminho do navegador até a API.
 *
 * O navegador só fala com a própria origem, e a API não aceita chamadas de outra (CORS fechado).
 * Uma regra de `rewrites` repassaria os pedidos, mas não saberia dizer à API de qual visitante é
 * cada um: todos chegariam com o endereço da Vercel e dividiriam o mesmo limite de uso.
 */

export interface Upstream {
  /** Endereço da API, sem o /api. */
  url: string;
  /** Ausente em desenvolvimento local. Nunca vai para log nem para a resposta. */
  secret?: string;
  timeoutMs?: number;
}

/** O navegador fechou a conexão. Ninguém lê esta resposta; o código só aparece nos logs. */
const CLIENT_CLOSED = 499;
/** Respostas que o HTTP proíbe de ter corpo, e que o construtor de Response recusa com um. */
const BODILESS = [204, 205, 304];

type ErrorText = "too_long" | "starting" | "timeout";

function text(request: Request, key: ErrorText): string {
  const english = /^\s*en\b/i.test(request.headers.get("Accept-Language") ?? "");
  return (english ? en : ptBR).errors[key];
}

function refuse(status: number, detail: string | { code: string; message: string }): Response {
  return Response.json({ detail }, { status, headers: { "Cache-Control": "no-store" } });
}

/** O código do erro ("ECONNREFUSED"), e nunca a mensagem: ela pode citar um cabeçalho com o segredo. */
function errorCode(error: unknown): string {
  if (!(error instanceof Error)) return "unknown";
  const cause = error.cause as { code?: unknown } | undefined;
  return typeof cause?.code === "string" ? cause.code : error.name;
}

export async function forward(request: Request, upstream: Upstream): Promise<Response> {
  // Aqui um ".." escrito como %2e%2e já foi resolvido, e pode ter saído de /api. O resto do servidor
  // (/docs, /health) não é para ser alcançado com o segredo.
  const { pathname, search } = new URL(request.url);
  if (!pathname.startsWith("/api/")) return new Response(null, { status: 404 });
  const deadline = AbortSignal.timeout(upstream.timeoutMs ?? UPSTREAM_TIMEOUT_MS);

  try {
    const body = await readBody(request);
    // Somar os textos, em vez de resolver um endereço contra o outro, mantém o %2F como veio.
    // Um espaço ou uma quebra de linha colados junto com o endereço no painel não fazem parte dele.
    const response = await fetch(`${upstream.url.trim().replace(/\/+$/, "")}${pathname}${search}`, {
      method: request.method,
      headers: requestHeaders(request.headers, upstream.secret),
      body,
      // Seguir um desvio levaria o segredo para o endereço que a resposta indicasse.
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.any([request.signal, deadline]),
    });
    // O corpo é lido inteiro aqui para o prazo valer para ele também. As respostas são JSON curto.
    const content = await response.arrayBuffer();
    return new Response(BODILESS.includes(response.status) ? null : content, {
      status: response.status,
      headers: responseHeaders(response.headers),
    });
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return refuse(413, { code: "body_too_large", message: text(request, "too_long") });
    }
    if (request.signal.aborted) return new Response(null, { status: CLIENT_CLOSED });

    // Aqui `detail` é só texto. Com um código, a tela entenderia que a API recusou o pedido, e ele
    // pode ter sido atendido: o que se perdeu foi a resposta.
    if (deadline.aborted) return refuse(504, text(request, "timeout"));
    console.error(`API proxy: no answer (${errorCode(error)})`);
    return refuse(502, text(request, "starting"));
  }
}
