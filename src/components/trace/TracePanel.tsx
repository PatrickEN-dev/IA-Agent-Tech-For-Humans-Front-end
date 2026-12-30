"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { readableTrace } from "@/lib/demo/trace";
import type { TurnTrace } from "@/types/api";
import { useBehindTheScenes } from "./behindTheScenes";
import { deciderKey } from "./describe";
import { TraceDetails } from "./TraceDetails";
import { TraceSheet } from "./TraceSheet";
import { useQuantity } from "./useQuantity";

function TraceLine({ trace }: { trace: TurnTrace }) {
  const t = useTranslations("trace");
  const { duration } = useQuantity();
  const [open, setOpen] = useState(false);
  const id = useId();

  const { calls } = trace.llm;
  const summary = [
    t(`decided_by.${deciderKey(trace.decided_by)}`),
    duration(trace.total_ms),
    calls === 0 ? t("no_model") : t("model_calls", { calls }),
  ].join(" · ");

  return (
    <>
      {/* A margem negativa devolve o espaço da área de toque de 44 px: a linha ocupa só a dela. */}
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(true)}
        className="group -my-2.5 -ml-1 inline-flex min-h-11 items-center self-start text-left text-xs text-ink-muted transition-colors hover:text-ink focus:outline-none"
      >
        <span className="inline-flex items-center gap-1 rounded px-1 tabular-nums group-focus-visible:ring-2 group-focus-visible:ring-navy-ink">
          <span>
            <span className="sr-only">{t("prefix")}</span> {summary}
          </span>
          <ChevronDown size={14} className="shrink-0" aria-hidden="true" />
        </span>
      </button>
      {open && (
        <TraceSheet id={id} summary={summary} onClose={() => setOpen(false)}>
          <TraceDetails trace={trace} />
        </TraceSheet>
      )}
    </>
  );
}

/** Uma linha discreta abaixo de cada resposta que diz como ela foi decidida. */
export function TracePanel({ trace }: { trace: TurnTrace | null }) {
  const shown = useBehindTheScenes();
  const readable = readableTrace(trace);
  return shown && readable ? <TraceLine trace={readable} /> : null;
}
