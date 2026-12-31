import { useTranslations } from "next-intl";
import { useMoney } from "@/lib/country/CountryProvider";
import { isClosedByCustomer } from "@/lib/credit/decision";
import type { Decision } from "@/types/api";

/** O que o balão, a folha e a mesa de crédito dizem de uma decisão com as mesmas palavras. */
export function useDecisionText(decision: Decision) {
  const t = useTranslations("credit.decision");
  const tOutcome = useTranslations("credit.outcome");
  const money = useMoney(decision.country);
  const { kind, outcome, limit_before, limit_after, score_before, score_after } = decision;

  const result = () => {
    if (isClosedByCustomer(decision)) return t("closed");
    if (decision.decided_by === "analyst" && (outcome === "approved" || outcome === "denied")) {
      return t(`by_person.${outcome}`);
    }
    if (kind === "limit_decrease" && outcome === "approved") return t("reduced");
    return tOutcome(outcome);
  };

  /** O que a decisão mudou. Nada quando não mudou nada. */
  const change = () => {
    if (limit_before !== limit_after) {
      return t("limit_change", { from: money(limit_before), to: money(limit_after) });
    }
    if (score_before !== score_after) {
      return t("score_change", { from: score_before, to: score_after });
    }
    return null;
  };

  return { result: result(), change: change() };
}
