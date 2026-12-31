"use client";

import { useTranslations } from "next-intl";
import { Bubble } from "@/components/ui/Bubble";
import { Button } from "@/components/ui/Button";
import { keepMoneyTogether } from "@/lib/format";
import type { Insight, Locale } from "@/types/api";
import type { ChipKey } from "./chips";

/**
 * Quem teve o cartão roubado lê o que fazer no próprio texto da resposta, que termina dizendo que este banco é
 * fictício. Um segundo aviso repetia a frase, e sumia na recarga, que só traz o texto.
 */
export const hasTip = (insight: Insight | null): insight is Insight =>
  insight !== null && insight.code !== "urgent_security";

interface InsightNoteProps {
  insight: Insight;
  locale: Locale;
  /** Serviço que o aviso sugere, quando ainda dá para usá-lo. */
  service?: ChipKey;
  disabled: boolean;
  onChip: (chip: ChipKey) => void;
}

/**
 * Uma observação sobre a situação do cliente, calculada pelo back-end a partir dos dados dele.
 *
 * É mais um balão, e não uma lâmpada ou uma caixa: elas diriam "dica de IA", e aqui não há IA. É uma conta.
 */
export function InsightNote({ insight, locale, service, disabled, onChip }: InsightNoteProps) {
  const t = useTranslations("chips");
  return (
    <Bubble>
      <p lang={locale}>{keepMoneyTogether(insight.message)}</p>
      {service && (
        <Button
          variant="secondary"
          disabled={disabled}
          onClick={() => onChip(service)}
          className="mb-1 mt-2.5 min-h-10"
        >
          {t(`${service}.label`)}
        </Button>
      )}
    </Bubble>
  );
}
