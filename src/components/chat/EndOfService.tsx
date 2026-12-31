"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { STATEMENT_INDENT } from "./StatementEntry";

interface EndOfServiceProps {
  signupEnabled: boolean;
  pending: boolean;
  onRestart: () => void;
  onCreateAccount: () => void;
}

/**
 * Fim de atendimento: o que dá para fazer agora.
 *
 * Quem foi bloqueado por errar o CPF três vezes precisa de uma saída visível, e não de um beco. O
 * novo atendimento abre na tela inicial, com todos os roteiros e clientes, então eles não se
 * repetem aqui, onde tomavam metade da conversa.
 */
export function EndOfService({
  signupEnabled,
  pending,
  onRestart,
  onCreateAccount,
}: EndOfServiceProps) {
  const t = useTranslations("end");
  const tPersona = useTranslations("persona");

  return (
    <div className="column pb-[18px] pt-3.5 [container-type:inline-size] short:py-2">
      <div className={STATEMENT_INDENT}>
        <h2 className="text-xl font-bold [word-spacing:0]">{t("title")}</h2>
        <p className="mt-0.5">{t("next")}</p>
        <div className="mt-3 flex flex-wrap gap-2.5 short:mt-2">
          <Button onClick={onRestart} disabled={pending} className="max-sm:grow">
            {t("start_over")}
          </Button>
          {signupEnabled && (
            <Button
              variant="secondary"
              onClick={onCreateAccount}
              disabled={pending}
              className="max-sm:grow"
            >
              {tPersona("create_account")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
