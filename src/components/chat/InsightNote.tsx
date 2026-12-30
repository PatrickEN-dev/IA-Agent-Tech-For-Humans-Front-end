"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { keepMoneyTogether } from "@/lib/format";
import type { Insight, Locale } from "@/types/api";
import type { ChipKey } from "./chips";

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
 * A faixa à esquerda é a mesma do aviso urgente, em outra cor. Uma lâmpada diria "dica de IA", e
 * aqui não há IA: é uma conta.
 */
export function InsightNote({ insight, locale, service, disabled, onChip }: InsightNoteProps) {
  const t = useTranslations("chips");
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded border border-l-4 border-accent/50 border-l-accent bg-accent/5 px-3 py-2.5 text-sm leading-relaxed">
      <p className="min-w-0 flex-1 basis-48 text-ink" lang={locale}>
        {keepMoneyTogether(insight.message)}
      </p>
      {service && (
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => onChip(service)}
          className="max-md:h-11"
        >
          {t(`${service}.label`)}
        </Button>
      )}
    </div>
  );
}
