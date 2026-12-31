"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

interface EndOfServiceProps {
  pending: boolean;
  onRestart: () => void;
}

/**
 * Fim de atendimento, no lugar do campo. Quem foi bloqueado por errar o documento três vezes precisa de uma
 * saída visível. A conversa nova abre com todos os exemplos e clientes, e por isso eles não se repetem aqui.
 */
export function EndOfService({ pending, onRestart }: EndOfServiceProps) {
  const t = useTranslations("end");
  return (
    <div className="flex flex-col gap-3">
      <p className="text-center text-sm text-ink-2">{t("title")}</p>
      <Button onClick={onRestart} disabled={pending} className="min-h-[3.25rem] w-full text-base">
        {t("start_over")}
      </Button>
    </div>
  );
}
