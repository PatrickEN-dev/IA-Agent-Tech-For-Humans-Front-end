"use client";

import { Lightbulb } from "lucide-react";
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

/** Uma observação sobre a situação do cliente, calculada pelo back-end a partir dos dados dele. */
export function InsightNote({ insight, locale, service, disabled, onChip }: InsightNoteProps) {
  const t = useTranslations("chips");
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded border border-accent/50 bg-accent/5 px-3 py-2 text-sm">
      <Lightbulb size={15} className="shrink-0 text-accent" aria-hidden="true" />
      <p className="min-w-0 flex-1 basis-40 text-ink" lang={locale}>
        {keepMoneyTogether(insight.message)}
      </p>
      {service && (
        <Button variant="secondary" size="sm" disabled={disabled} onClick={() => onChip(service)}>
          {t(`${service}.label`)}
        </Button>
      )}
    </div>
  );
}
