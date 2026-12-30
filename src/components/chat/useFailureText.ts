import { useTranslations } from "next-intl";
import type { Failure } from "@/lib/conversation/failure";

/** A frase de uma falha, no idioma da tela. A explicação do servidor, quando existe, vem antes. */
export function useFailureText(): (failure: Failure) => string {
  const t = useTranslations("errors");
  return ({ reason, detail, retryAfterSeconds }) => {
    if (detail) return detail;
    if (reason === "rate_limited" && retryAfterSeconds) {
      return t("rate_limited_for", { seconds: retryAfterSeconds });
    }
    return t(reason);
  };
}
