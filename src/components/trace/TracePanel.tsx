"use client";

import { FoldButton } from "@/components/ui/Fold";
import { readableTrace } from "@/lib/demo/trace";
import { cn } from "@/lib/utils";
import type { TurnTrace } from "@/types/api";
import { useBehindTheScenes } from "./behindTheScenes";
import { useTraceSheet } from "./useTraceSheet";

interface TracePanelProps {
  trace: TurnTrace | null;
  /** No pé de uma decisão ela é a linha principal, e não uma nota. */
  inReceipt?: boolean;
}

function TraceLine({ trace, inReceipt }: TracePanelProps & { trace: TurnTrace }) {
  const { summary, trigger, sheet } = useTraceSheet(trace);

  return (
    <>
      {/* A margem negativa devolve a folga da área de toque: a linha ocupa só a dela, mesmo quebrada em duas. */}
      <FoldButton
        {...trigger}
        className={cn(
          "flex w-fit tabular-nums",
          inReceipt ? "-my-2.5 py-2.5 text-base font-semibold text-ink" : "-my-3 py-3 text-sm text-ink-2"
        )}
      >
        {summary}
      </FoldButton>
      {sheet}
    </>
  );
}

/** Uma linha discreta em cada resposta que diz como ela foi decidida. */
export function TracePanel({ trace, inReceipt }: TracePanelProps) {
  const shown = useBehindTheScenes();
  const readable = readableTrace(trace);
  return shown && readable ? <TraceLine trace={readable} inReceipt={inReceipt} /> : null;
}
