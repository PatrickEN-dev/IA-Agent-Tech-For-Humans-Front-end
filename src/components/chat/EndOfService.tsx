"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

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
    <div className="flex flex-col gap-x-6 gap-y-3 px-4 py-4 md:px-6 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <h2 className="text-sm font-semibold text-ink">{t("title")}</h2>
        <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{t("next")}</p>
      </div>
      {/* No tablet o painel lateral estreita a conversa, e os dois botões não cabem em uma linha. */}
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row md:max-lg:flex-col">
        <Button onClick={onRestart} disabled={pending} className="max-md:h-11">
          {t("start_over")}
        </Button>
        {signupEnabled && (
          <Button
            variant="secondary"
            onClick={onCreateAccount}
            disabled={pending}
            className="max-md:h-11"
          >
            {tPersona("create_account")}
          </Button>
        )}
      </div>
    </div>
  );
}
