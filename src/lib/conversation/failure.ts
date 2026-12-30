import { isFields, textOrNull } from "@/lib/fields";
import { HttpError } from "@/lib/http";

export type FailureReason =
  | "network"
  | "timeout"
  | "starting"
  | "unavailable"
  | "too_long"
  | "not_understood"
  | "rate_limited"
  | "customer_locked"
  | "session_ended"
  | "unexpected";

/**
 * O que deu errado, sem o texto.
 *
 * A frase sai do catálogo na hora de desenhar a tela, então acompanha a troca de idioma. Só
 * `detail` já vem pronto: é a explicação que o back-end escreveu, no idioma do pedido.
 */
export interface Failure {
  reason: FailureReason;
  detail: string | null;
  retryAfterSeconds: number | null;
}

/** Falhas em que o servidor nem chegou a responder: a interface deixa de se dizer online. */
export function isUnreachable(failure: Failure): boolean {
  return ["network", "timeout", "starting"].includes(failure.reason);
}

/**
 * O servidor recusou o pedido, então ele com certeza não foi executado.
 *
 * Nas outras falhas não dá para saber: a resposta pode ter se perdido depois de o pedido ser
 * atendido. Dizer "não enviada" nesse caso faria o cliente pedir a mesma coisa duas vezes. Um erro
 * do servidor é uma delas mesmo quando traz uma explicação: ele pode ter quebrado depois de gravar.
 */
export function wasRefused(failure: Failure): boolean {
  if (failure.reason === "unavailable" || isUnreachable(failure)) return false;
  const refusals: FailureReason[] = [
    "too_long",
    "not_understood",
    "rate_limited",
    "customer_locked",
    "session_ended",
  ];
  return failure.detail !== null || refusals.includes(failure.reason);
}

/** Um erro com código é uma regra de negócio, e a frase dela diz mais do que a geral do status. */
function codeOf(detail: unknown): string | null {
  return isFields(detail) ? textOrNull(detail.code) : null;
}

function reasonFor(error: HttpError): FailureReason {
  if (error.kind === "network") return "network";
  if (error.kind === "timeout") return "timeout";
  if (error.kind !== "http") return "unexpected";

  switch (error.status) {
    case 401:
      return "session_ended";
    case 413:
      return "too_long";
    case 422:
      return "not_understood";
    case 429:
      // Os dois pedem para esperar, mas só um é sobre a pressa de quem usa. No outro é o cliente que
      // está bloqueado, e a saída é voltar depois ou entrar com outro.
      return codeOf(error.detail) === "cpf_locked" ? "customer_locked" : "rate_limited";
    // O Render responde assim enquanto acorda; a Vercel, quando a espera estoura.
    case 502:
    case 503:
    case 504:
      return "starting";
    case 500:
      return "unavailable";
    default:
      return "unexpected";
  }
}

/** Só texto de negócio. A lista dos 422 descreve campos do JSON, o que não ajuda o cliente. */
function readableDetail(detail: unknown): string | null {
  return textOrNull(isFields(detail) ? detail.message : detail);
}

export function describeFailure(error: unknown): Failure {
  if (!(error instanceof HttpError)) {
    return { reason: "unexpected", detail: null, retryAfterSeconds: null };
  }
  const reason = reasonFor(error);
  return {
    reason,
    detail:
      reason === "unexpected" || codeOf(error.detail) ? readableDetail(error.detail) : null,
    retryAfterSeconds: error.retryAfterSeconds,
  };
}
