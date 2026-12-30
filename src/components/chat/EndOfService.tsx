"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { DemoOptions } from "@/lib/conversation/store";
import { PersonaPicker } from "./PersonaPicker";

interface EndOfServiceProps {
  demo: DemoOptions;
  pending: boolean;
  onRestart: () => void;
  onSelectPersona: (personaId: string) => void;
  onCreateAccount: () => void;
}

/**
 * Fim de atendimento.
 *
 * No modo de demonstração o encerramento também lista as personas: quem foi bloqueado por errar
 * o CPF três vezes precisa de uma saída visível, não de um beco.
 */
export function EndOfService({
  demo,
  pending,
  onRestart,
  onSelectPersona,
  onCreateAccount,
}: EndOfServiceProps) {
  const t = useTranslations("end");
  const hasDemo = demo.personas.length > 0 || demo.signupEnabled;

  return (
    <div className="space-y-3 px-4 py-4 md:px-6">
      <div className="flex flex-col gap-3 rounded border border-line bg-surface-muted p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-ink">{t("title")}</h2>
          <p className="mt-0.5 text-sm text-ink-muted">{t("thanks")}</p>
        </div>
        <Button onClick={onRestart} disabled={pending}>
          {t("start_over")}
        </Button>
      </div>

      {hasDemo && (
        <div className="rounded border border-line p-4">
          <PersonaPicker
            personas={demo.personas}
            signupEnabled={demo.signupEnabled}
            disabled={pending}
            onSelect={onSelectPersona}
            onCreateAccount={onCreateAccount}
          />
        </div>
      )}
    </div>
  );
}
