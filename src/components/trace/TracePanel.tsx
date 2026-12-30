"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { readableTrace } from "@/lib/demo/trace";
import type { TurnTrace } from "@/types/api";
import { useBehindTheScenes } from "./behindTheScenes";
import { useTraceSheet } from "./useTraceSheet";

function TraceLine({ trace }: { trace: TurnTrace }) {
  const t = useTranslations("trace");
  const { summary, trigger, sheet } = useTraceSheet(trace);

  return (
    <>
      {/* A margem negativa devolve o espaço da área de toque de 44 px: a linha ocupa só a dela. */}
      <button
        {...trigger}
        className="group -my-2.5 -ml-1 inline-flex min-h-11 items-center self-start text-left text-xs text-ink-muted transition-colors hover:text-ink focus:outline-none"
      >
        <span className="inline-flex items-center gap-1 rounded px-1 tabular-nums group-focus-visible:ring-2 group-focus-visible:ring-navy-ink">
          <span>
            <span className="sr-only">{t("prefix")}</span> {summary}
          </span>
          <ChevronDown size={14} className="shrink-0" aria-hidden="true" />
        </span>
      </button>
      {sheet}
    </>
  );
}

/** Uma linha discreta abaixo de cada resposta que diz como ela foi decidida. */
export function TracePanel({ trace }: { trace: TurnTrace | null }) {
  const shown = useBehindTheScenes();
  const readable = readableTrace(trace);
  return shown && readable ? <TraceLine trace={readable} /> : null;
}
