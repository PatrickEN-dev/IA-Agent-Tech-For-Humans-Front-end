import { COUNTRIES } from "@/lib/country/table";
import type { Decision } from "@/types/api";

/** Os motivos de um pedido que terminou por um ato do cliente, e não por uma recusa. */
const CLOSED_BY_CUSTOMER = new Set([
  "WITHDRAWN_BY_CUSTOMER",
  "SUPERSEDED_BY_DECREASE",
  "SUPERSEDED_BY_INCREASE",
]);

/** O ato do cliente que encerrou o pedido, nas palavras do servidor. */
export function closingReason(decision: Decision): string | undefined {
  return decision.reasons.find((reason) => CLOSED_BY_CUSTOMER.has(reason.code))?.text;
}

export function isClosedByCustomer(decision: Decision): boolean {
  return closingReason(decision) !== undefined;
}

/** O banco disse não. Um pedido que o cliente encerrou também chega como "denied", e não conta. */
export function isDenied(decision: Decision): boolean {
  return decision.outcome === "denied" && !isClosedByCustomer(decision);
}

/** Uma recusa em um país onde ela precisa dizer os motivos, e avisar que é uma demonstração. */
export function mustNameReasons(decision: Decision): boolean {
  return isDenied(decision) && COUNTRIES[decision.country ?? "BR"].namesReasons;
}

/**
 * Os fatores que mais pesaram, onde a recusa precisa dizê-los. Se quem recusou foi uma pessoa, o motivo é o que ela
 * escreveu, e não os pontos.
 */
export function principalReasons(decision: Decision): { code: string; label: string }[] {
  if (!mustNameReasons(decision) || decision.analyst_reason !== null) return [];
  return decision.principal_reasons ?? [];
}
