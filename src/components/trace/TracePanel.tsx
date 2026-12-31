"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FoldButton } from "@/components/ui/Fold";
import { Sheet } from "@/components/ui/Sheet";
import { readableTrace } from "@/lib/demo/trace";
import { cn } from "@/lib/utils";
import type { TurnTrace } from "@/types/api";
import { useBehindTheScenes } from "./behindTheScenes";
import { deciderKey } from "./describe";
import { TraceDetails } from "./TraceDetails";
import { useQuantity } from "./useQuantity";

interface TracePanelProps {
  trace: TurnTrace | null;
  /** Na folha de uma decisão ela é mais uma linha do texto, e não uma nota abaixo de um balão. */
  inReceipt?: boolean;
}

function TraceLine({ trace, inReceipt }: TracePanelProps & { trace: TurnTrace }) {
  const t = useTranslations("trace");
  const { duration, cost } = useQuantity();
  const [open, setOpen] = useState(false);

  const { calls, cost_usd: price } = trace.llm;
  const line = t(`line.${deciderKey(trace.decided_by)}`, {
    time: duration(trace.total_ms),
    model: calls === 0 ? t("no_model") : t("model_calls", { calls }),
  });
  // Só quando houve cobrança: "sem modelo" já diz que a resposta não custou nada.
  const summary = calls > 0 && price > 0 ? `${line}, ${cost(price)}` : line;

  return (
    <>
      {/* A margem negativa devolve a folga da área de toque: a linha ocupa só a dela, mesmo quebrada em duas. */}
      <FoldButton
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          "flex w-fit tabular-nums text-ink-2",
          inReceipt ? "text-md" : "-my-3 ml-3.5 py-3 text-sm"
        )}
      >
        {summary}
      </FoldButton>
      {/* Por cima, e não dentro da conversa: a resposta não muda de altura, e a lista não rola sozinha. */}
      {open && (
        <Sheet title={t("title")} onClose={() => setOpen(false)}>
          <TraceDetails trace={trace} summary={summary} />
        </Sheet>
      )}
    </>
  );
}

/** Uma linha discreta abaixo de cada resposta, que diz como ela foi decidida. Só para quem ligou os bastidores. */
export function TracePanel({ trace, inReceipt }: TracePanelProps) {
  const shown = useBehindTheScenes();
  const readable = readableTrace(trace);
  return shown && readable ? <TraceLine trace={readable} inReceipt={inReceipt} /> : null;
}
