import { HttpError } from "@/lib/http";
import type { ApiErrorDetail } from "@/types/api";

export type FailureReason =
  | "network"
  | "timeout"
  | "starting"
  | "unavailable"
  | "too_long"
  | "not_understood"
  | "rate_limited"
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
 * atendido. Dizer "não enviada" nesse caso faria o cliente pedir a mesma coisa duas vezes.
 */
export function wasRefused(failure: Failure): boolean {
  const refusals: FailureReason[] = ["too_long", "not_understood", "rate_limited", "session_ended"];
  return failure.detail !== null || refusals.includes(failure.reason);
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
      return "rate_limited";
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
function readableDetail(detail: ApiErrorDetail | undefined): string | null {
  if (typeof detail === "string") return detail;
  if (!detail || Array.isArray(detail)) return null;
  return detail.message ?? null;
}

/** Um erro com código é uma regra de negócio, e a frase dela diz mais do que a geral do status. */
function isBusinessRule(detail: ApiErrorDetail | undefined): boolean {
  return typeof detail === "object" && !Array.isArray(detail) && Boolean(detail.code);
}

export function describeFailure(error: unknown): Failure {
  if (!(error instanceof HttpError)) {
    return { reason: "unexpected", detail: null, retryAfterSeconds: null };
  }
  const reason = reasonFor(error);
  return {
    reason,
    detail:
      reason === "unexpected" || isBusinessRule(error.detail) ? readableDetail(error.detail) : null,
    retryAfterSeconds: error.retryAfterSeconds,
  };
}
