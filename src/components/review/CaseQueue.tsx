import { useTranslations } from "next-intl";
import { useDateTime, useMoney } from "@/lib/country/CountryProvider";
import { cn } from "@/lib/utils";
import type { ReviewCase } from "@/types/api";
import { statusOf } from "./caseStatus";

interface QueuedCaseProps {
  item: ReviewCase;
  isSelected: boolean;
  onSelect: () => void;
}

function QueuedCase({ item, isSelected, onSelect }: QueuedCaseProps) {
  const t = useTranslations("review");
  const money = useMoney(item.country);
  const dateTime = useDateTime(item.country);

  return (
    <button
      type="button"
      aria-current={isSelected ? "true" : undefined}
      onClick={onSelect}
      className={cn(
        "block w-full rounded-lg px-[16px] py-3 text-left",
        isSelected ? "forced-fill bg-bubble" : "hover:bg-bubble/60"
      )}
    >
      <span className="block font-semibold [overflow-wrap:anywhere]">
        {item.customer_name || t("unnamed")}
      </span>
      {item.requested !== null && (
        <span className="block tabular-nums [overflow-wrap:anywhere]">{money(item.requested)}</span>
      )}
      <span
        className={cn(
          "flex flex-wrap justify-between gap-x-3 text-sm text-ink-2",
          isSelected && "forced-colors:text-inherit"
        )}
      >
        <span>{t(`status.${statusOf(item)}`)}</span>
        <span className="tabular-nums">{dateTime(item.created_at)}</span>
      </span>
    </button>
  );
}

interface CaseQueueProps {
  cases: ReviewCase[];
  selected: string;
  onSelect: (protocol: string) => void;
}

/** Os pedidos como uma lista de conversas. O que está aberto fica em cinza. */
export function CaseQueue({ cases, selected, onSelect }: CaseQueueProps) {
  const t = useTranslations("review");
  return (
    // Sem lugar ao lado, um pedido só repetiria o cabeçalho que vem logo abaixo.
    <nav aria-label={t("queue")} className={cn(cases.length === 1 && "max-[1099px]:hidden")}>
      <ul className="space-y-1">
        {cases.map((item) => (
          <li key={item.protocol}>
            <QueuedCase
              item={item}
              isSelected={item.protocol === selected}
              onSelect={() => onSelect(item.protocol)}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}
