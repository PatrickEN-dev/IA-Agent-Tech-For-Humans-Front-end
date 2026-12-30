"use client";

import { useTranslations, type Messages } from "next-intl";
import type { OrchestratorState } from "@/types/api";

interface FlowStep {
  flow: keyof Messages["flow"]["name"];
  step: keyof Messages["flow"]["step"];
  index: number;
  total: number;
}

type FlowName = FlowStep["flow"];
type StepName = FlowStep["step"];

/** Etapas de cada coleta, na ordem em que o back-end pergunta. */
const FLOWS: Record<FlowName, [StepName, ...OrchestratorState[]][]> = {
  identification: [
    ["cpf", "collecting_cpf"],
    ["birthdate", "collecting_birthdate"],
  ],
  signup: [
    ["name", "signup_name"],
    ["birthdate", "signup_birthdate"],
    ["cpf", "signup_cpf"],
    ["cep", "signup_cep"],
  ],
  increase: [["limit", "credit_increase_flow"]],
  // O estado se chama `credit_flow` por herança, e só pergunta o valor de uma redução.
  decrease: [["limit", "credit_flow"]],
  profile: [
    ["income", "interview_flow", "interview_income"],
    ["employment", "interview_employment"],
    ["expenses", "interview_expenses"],
    ["dependents", "interview_dependents"],
    ["debts", "interview_debts"],
    ["review", "interview_confirm"],
  ],
  exchange: [
    ["currency_from", "exchange_flow", "exchange_from"],
    ["currency_to", "exchange_to"],
  ],
};

const STEP_BY_STATE = new Map<OrchestratorState, FlowStep>(
  Object.entries(FLOWS).flatMap(([flow, steps]) =>
    steps.flatMap(([step, ...states], index) =>
      states.map((state): [OrchestratorState, FlowStep] => [
        state,
        { flow: flow as FlowName, step, index: index + 1, total: steps.length },
      ])
    )
  )
);

export function getFlowStep(state: OrchestratorState): FlowStep | null {
  return STEP_BY_STATE.get(state) ?? null;
}

/** Texto curto da etapa atual, para o painel lateral. */
export function useStageLabel(state: OrchestratorState): string {
  const t = useTranslations("flow");
  const current = getFlowStep(state);
  if (current) return `${t(`name.${current.flow}`)} · ${t(`step.${current.step}`)}`;
  if (state === "authenticated") return t("menu");
  if (state === "goodbye") return t("ended");
  return t("start");
}

export function FlowProgress({ state, className }: { state: OrchestratorState; className?: string }) {
  const t = useTranslations("flow");
  const current = getFlowStep(state);
  if (!current) return null;

  const { index, total } = current;
  const flow = t(`name.${current.flow}`);
  const step = t(`step.${current.step}`);

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3 text-xs" aria-hidden="true">
        <span className="font-medium text-ink">{flow}</span>
        <span className="text-right tabular-nums text-ink-muted">
          {t("progress", { step, index, total })}
        </span>
      </div>
      <div
        className="mt-1.5 h-1 overflow-hidden bg-line"
        role="progressbar"
        aria-label={flow}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index}
        aria-valuetext={t("progress_text", { step, index, total })}
      >
        <div
          className="h-full bg-navy-ink transition-[width] duration-300"
          style={{ width: `${Math.round((index / total) * 100)}%` }}
        />
      </div>
    </div>
  );
}
