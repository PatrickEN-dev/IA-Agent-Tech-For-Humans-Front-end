import { useLocale, useTranslations } from "next-intl";
import { formatDateTime, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReviewCase } from "@/types/api";
import { statusOf } from "./caseStatus";

interface CaseQueueProps {
  cases: ReviewCase[];
  selected: string;
  onSelect: (protocol: string) => void;
}

export function CaseQueue({ cases, selected, onSelect }: CaseQueueProps) {
  const t = useTranslations("review");
  const locale = useLocale();

  return (
    // No celular, uma fila de um só repetiria o cabeçalho do caso logo abaixo.
    <nav aria-label={t("queue")} className={cn(cases.length === 1 && "max-md:hidden")}>
      <ul className="divide-y divide-line overflow-hidden rounded border border-line bg-surface">
        {cases.map((item) => {
          const isSelected = item.protocol === selected;
          return (
            <li key={item.protocol}>
              <button
                type="button"
                aria-current={isSelected ? "true" : undefined}
                onClick={() => onSelect(item.protocol)}
                className={cn(
                  "w-full border-l-[3px] px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-ink",
                  isSelected
                    ? "forced-fill border-l-navy-ink bg-navy-tint"
                    : "border-l-transparent hover:bg-surface-muted"
                )}
              >
                <span className="block text-sm font-medium text-ink [overflow-wrap:anywhere]">
                  {item.customer_name || t("unnamed")}
                </span>
                {item.requested !== null && (
                  <span className="mt-0.5 block text-sm tabular-nums text-ink">
                    {formatMoney(item.requested, locale)}
                  </span>
                )}
                <span className="mt-0.5 block text-xs text-ink-muted">
                  <span className="block">{t(`status.${statusOf(item)}`)}</span>
                  <span className="block">{formatDateTime(item.created_at, locale)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
