"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { FoldButton } from "@/components/ui/Fold";
import { Unbroken } from "@/components/ui/Unbroken";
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
    <li className="flex items-baseline justify-between gap-4">
      <div className="min-w-0">
        <p className={cn(status === "skipped" && "text-ink-2")}>{step.label}</p>
        {step.detail && (
          <p className="text-sm text-ink-2">
            <Unbroken>{step.detail}</Unbroken>
          </p>
        )}
      </div>
      <p className="shrink-0 text-right text-sm tabular-nums text-ink-2">
        {status !== "ok" && (
          <span className={cn("block", failed && "font-semibold text-fail")}>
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
        <FoldButton
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
        >
          {t("json")}
        </FoldButton>
        <Link href="/how-it-works" className="link">
          {t("learn_more")}
        </Link>
      </div>
      {open && (
        // Quebra as linhas e rola com o painel: uma área de rolagem dentro de outra prende o dedo.
        <pre id={id} className="mt-2 whitespace-pre-wrap rounded-lg bg-quiet p-4 font-sans text-sm tabular-nums">
          {JSON.stringify(trace, null, 2)}
        </pre>
      )}
    </div>
  );
}

/** Três frases para qualquer pessoa, e só depois os passos. A primeira linha é a mesma da resposta de que se fala. */
export function TraceDetails({ trace, summary }: { trace: TurnTrace; summary: string }) {
  const t = useTranslations("trace");
  const { duration, cost } = useQuantity();
  const { llm, steps } = trace;
  const time = duration(trace.total_ms);

  return (
    <div className="space-y-6 px-5 pb-7 text-base [overflow-wrap:anywhere] md:px-6">
      <p className="text-sm tabular-nums text-ink-2">{summary}</p>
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
          <ol lang={trace.locale} className="mt-2 space-y-3">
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
