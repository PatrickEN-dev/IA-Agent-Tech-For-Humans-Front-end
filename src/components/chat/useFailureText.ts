import { useTranslations } from "next-intl";
import type { Failure } from "@/lib/conversation/failure";

/**
 * A frase de uma falha, no idioma da tela. A explicação do servidor, quando existe, vem antes. Menos
 * no bloqueio de um cliente: ela diz "alguns minutos", e aqui se sabe quantos.
 */
export function useFailureText(): (failure: Failure) => string {
  const t = useTranslations("errors");
  return ({ reason, detail, retryAfterSeconds }) => {
    if (reason === "customer_locked" && retryAfterSeconds) {
      return t("customer_locked_for", { minutes: Math.ceil(retryAfterSeconds / 60) });
    }
    if (detail) return detail;
    if (reason === "rate_limited" && retryAfterSeconds) {
      return t("rate_limited_for", { seconds: retryAfterSeconds });
    }
    return t(reason);
  };
}
