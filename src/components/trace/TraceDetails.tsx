"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { TraceStep, TurnTrace } from "@/types/api";
import { authorKey, deciderKey } from "./describe";
import { useQuantity } from "./useQuantity";

function Step({ step }: { step: TraceStep }) {
  const t = useTranslations("trace");
  const { duration } = useQuantity();
  const { status } = step;
  const failed = status === "rejected" || status === "error";

  return (
    <li className="flex items-baseline justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <p className={cn("font-medium", status === "skipped" && "text-ink-muted")}>{step.label}</p>
        {step.detail && (
          <p className="mt-0.5 text-ink-muted [overflow-wrap:anywhere]">{step.detail}</p>
        )}
      </div>
      <p className="shrink-0 text-right text-xs tabular-nums text-ink-muted">
        {status !== "ok" && (
          <span className={cn("block", failed && "font-medium text-danger")}>
            {t(`status.${status}`)}
          </span>
        )}
        {step.ms !== null && status !== "skipped" && duration(step.ms)}
      </p>
    </li>
  );
}

/** O registro cru, para quem quiser conferir, e o caminho para a explicação completa. */
function Footer({ trace }: { trace: TurnTrace }) {
  const t = useTranslations("trace");
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
          className="inline-flex min-h-11 items-center gap-1 rounded font-medium text-navy-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
        >
          {t("json")}
          <ChevronDown size={14} className={cn(open && "rotate-180")} aria-hidden="true" />
        </button>
        <Link
          href="/how-it-works"
          className="inline-flex min-h-11 items-center rounded font-medium text-navy-ink underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
        >
          {t("learn_more")}
        </Link>
      </div>
      {open && (
        // tabIndex: é uma área com rolagem própria, que o teclado também precisa alcançar.
        <pre
          id={id}
          tabIndex={0}
          role="region"
          aria-label={t("json")}
          className="max-h-80 overflow-auto rounded border border-line bg-surface-muted p-3 text-xs leading-relaxed focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
        >
          {JSON.stringify(trace, null, 2)}
        </pre>
      )}
    </div>
  );
}

/** Três frases para qualquer pessoa, e só depois os passos. */
export function TraceDetails({ trace }: { trace: TurnTrace }) {
  const t = useTranslations("trace");
  const { duration, cost } = useQuantity();
  const { llm, steps } = trace;
  const time = duration(trace.total_ms);

  return (
    <div className="space-y-5 text-sm leading-relaxed">
      <div className="space-y-2">
        <p>{t(`understood.${deciderKey(trace.decided_by)}`)}</p>
        <p>{t(`author.${authorKey(trace)}`, { version: trace.policy_version ?? "" })}</p>
        <p>
          {llm.calls === 0
            ? t("cost.none", { time })
            : t("cost.calls", { time, calls: llm.calls, model: llm.model ?? t("the_model") })}
          {llm.calls > 0 &&
            llm.cost_usd > 0 &&
            ` ${t("cost.price", {
              input: llm.input_tokens,
              output: llm.output_tokens,
              price: cost(llm.cost_usd),
            })}`}
        </p>
      </div>

      {steps.length > 0 && (
        <section>
          <h3 className="font-semibold">{t("steps")}</h3>
          {/* Os passos vêm escritos do back-end, no idioma em que a resposta foi dada. */}
          <ol lang={trace.locale} className="mt-2 divide-y divide-line border-y border-line">
            {steps.map((step, index) => (
              <Step key={index} step={step} />
            ))}
          </ol>
        </section>
      )}

      <Footer trace={trace} />
    </div>
  );
}
