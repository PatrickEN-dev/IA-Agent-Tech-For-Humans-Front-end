import type { Messages } from "next-intl";
import { useTranslations } from "next-intl";
import { useMoney } from "@/lib/country/CountryProvider";
import type { Decision } from "@/types/api";

type ReasonCode = keyof Messages["review"]["case"]["reason"];

/**
 * O motivo de uma decisão escrito para quem analisa.
 *
 * O texto do back-end fala com o cliente ("o teto do seu score"), e na mesa de crédito "seu" é o
 * analista. O código do motivo e os números já vêm na decisão, então a frase é montada aqui. `null`
 * quando o motivo não tem versão própria, ou falta um número dela: aí vale o texto do back-end, porque
 * uma frase sem o valor diria menos do que ele.
 */
export function useNeutralReason(decision: Decision): (code: string) => string | null {
  const t = useTranslations("review.case.reason");
  const money = useMoney(decision.country);

  return (code) => {
    if (!t.has(code as ReasonCode)) return null;
    if (code === "WITHIN_REVIEW_BAND" && decision.review_limit == null) return null;
    return t(code as ReasonCode, {
      limit: money(decision.limit_before),
      ceiling: money(decision.ceiling),
      review_limit: money(decision.review_limit ?? 0),
      score: decision.score_before,
    });
  };
}
