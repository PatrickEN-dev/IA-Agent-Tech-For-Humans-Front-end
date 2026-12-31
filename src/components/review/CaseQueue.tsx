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
        // O fundo passa da coluna, para o texto dentro dele ficar na linha do título da página. Em `px`, como a
        // margem que ele ocupa.
        "-ml-gutter block w-[calc(100%+40px)] px-gutter pb-4 pt-3.5 text-left leading-[1.4] md:ml-[-16px] md:w-[calc(100%+16px)] md:px-[16px]",
        isSelected
          ? // A orelha da folha aberta. O foco fica por dentro: a tinta dela não se lê na mesa escura.
            "paper paper-copy focus-visible:outline-offset-[-6px]"
          : "hover:bg-quiet"
      )}
    >
      <span
        className={cn("block font-bold [overflow-wrap:anywhere]", !isSelected && "link-inline")}
      >
        {item.customer_name || t("unnamed")}
      </span>
      {item.requested !== null && (
        <span className="block tabular-nums [overflow-wrap:anywhere]">{money(item.requested)}</span>
      )}
      <span className="block text-sm leading-[1.4] text-ink-2">{t(`status.${statusOf(item)}`)}</span>
      <span className="block text-sm leading-[1.4] tabular-nums text-ink-2">
        {dateTime(item.created_at)}
      </span>
    </button>
  );
}

interface CaseQueueProps {
  cases: ReviewCase[];
  selected: string;
  onSelect: (protocol: string) => void;
}

/** Os pedidos soltos na mesa. O que está aberto tem a cor da folha dele, e encosta nela. */
export function CaseQueue({ cases, selected, onSelect }: CaseQueueProps) {
  const t = useTranslations("review");
  return (
    // No celular, um pedido só repetiria o cabeçalho que vem logo abaixo.
    <nav
      aria-label={t("queue")}
      className={cn("min-[1100px]:pt-[26px]", cases.length === 1 && "max-md:hidden")}
    >
      <ul className="md:flex md:flex-wrap md:items-end md:gap-x-4 min-[1100px]:block">
        {cases.map((item) => (
          <li key={item.protocol} className="min-w-0">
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
