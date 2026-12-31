"use client";

import { useTranslations, type Messages } from "next-intl";
import { useCountry } from "@/lib/country/CountryProvider";
import { COUNTRIES } from "@/lib/country/table";
import type { Country, OrchestratorState } from "@/types/api";

interface FlowStep {
  flow: keyof Messages["flow"]["name"];
  step: keyof Messages["flow"]["step"];
  index: number;
  total: number;
}

type FlowName = FlowStep["flow"];
type StepName = FlowStep["step"];

/** Etapas de cada coleta, na ordem em que o back-end pergunta, com as que só um dos países tem. */
const FLOWS: Record<FlowName, [StepName, OrchestratorState][]> = {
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
    ["income", "interview_income"],
    ["employment", "interview_employment"],
    ["expenses", "interview_expenses"],
    ["dependents", "interview_dependents"],
    ["debts", "interview_debts"],
    ["review", "interview_confirm"],
  ],
  exchange: [
    ["currency_from", "exchange_from"],
    ["currency_to", "exchange_to"],
  ],
};

/** O banco americano não pergunta por dependentes, e entrega o ID no lugar de pedir um. */
function isAsked(step: StepName, flow: FlowName, country: Country): boolean {
  const { asksDependents, document } = COUNTRIES[country];
  if (step === "dependents") return asksDependents;
  return !(flow === "signup" && step === "cpf") || document === "cpf";
}

export function getFlowStep(state: OrchestratorState, country: Country = "BR"): FlowStep | null {
  for (const flow of Object.keys(FLOWS) as FlowName[]) {
    const steps = FLOWS[flow].filter(([step]) => isAsked(step, flow, country));
    const index = steps.findIndex(([, known]) => known === state);
    if (index < 0) continue;
    // A conferência não é uma pergunta: o assistente promete quatro, e a barra dizia "1 de 5".
    const total = steps.filter(([step]) => step !== "review").length;
    return { flow, step: steps[index][0], index: Math.min(index + 1, total), total };
  }
  return null;
}

/** Texto curto da etapa atual, para o painel lateral. */
export function useStageLabel(state: OrchestratorState): string {
  const t = useTranslations("flow");
  const current = getFlowStep(state, useCountry());
  if (current) return `${t(`name.${current.flow}`)}: ${t(`step.${current.step}`)}`;
  if (state === "authenticated") return t("menu");
  if (state === "goodbye") return t("ended");
  return t("start");
}

export function FlowProgress({ state, className }: { state: OrchestratorState; className?: string }) {
  const t = useTranslations("flow");
  const current = getFlowStep(state, useCountry());
  if (!current) return null;

  const { index, total } = current;
  const flow = t(`name.${current.flow}`);
  const step = t(`step.${current.step}`);
  const isReview = current.step === "review";

  return (
    <div className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm" aria-hidden="true">
        <span className="font-semibold">{flow}</span>
        <span className="tabular-nums text-ink-2">
          {isReview ? step : t("progress", { step, index, total })}
        </span>
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden bg-quiet"
        role="progressbar"
        aria-label={flow}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index}
        aria-valuetext={isReview ? step : t("progress_text", { step, index, total })}
      >
        <div
          className="forced-fill h-full bg-ink"
          style={{ width: `${Math.round((index / total) * 100)}%` }}
        />
      </div>
    </div>
  );
}
