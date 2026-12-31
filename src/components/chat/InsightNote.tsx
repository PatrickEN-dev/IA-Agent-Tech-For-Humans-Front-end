"use client";

import { useTranslations } from "next-intl";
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
 * É mais um parágrafo da resposta, e não uma lâmpada ou uma caixa: elas diriam "dica de IA", e aqui não
 * há IA. É uma conta.
 */
export function InsightNote({ insight, locale, service, disabled, onChip }: InsightNoteProps) {
  const t = useTranslations("chips");
  return (
    // Sobe o que a lista de cartões desce: a distância é a de um parágrafo para o outro.
    <div className="-mt-2 max-w-[35em] md:-mt-2.5">
      <p lang={locale}>{keepMoneyTogether(insight.message)}</p>
      {service && (
        <button type="button" disabled={disabled} onClick={() => onChip(service)} className="link">
          {t(`${service}.label`)}
        </button>
      )}
    </div>
  );
}
