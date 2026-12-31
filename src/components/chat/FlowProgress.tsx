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

interface FlowProgressProps {
  state: OrchestratorState;
  /** Ausente quando não há o que cancelar. */
  onCancel: (() => void) | null;
}

/** Em uma coleta de dados, uma linha acima do campo: em que pergunta se está, e a saída. */
export function FlowProgress({ state, onCancel }: FlowProgressProps) {
  const t = useTranslations("flow");
  const tChips = useTranslations("chips");
  const current = getFlowStep(state, useCountry());
  if (!current && !onCancel) return null;

  // Um aumento só pergunta o valor, e "Pergunta 1 de 1" não diz nada. Na conferência não há pergunta.
  const isCounted = current !== null && current.total > 1 && current.step !== "review";
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 px-1.5 text-sm text-ink-2 short:min-h-9">
      <p>
        {isCounted
          ? t("progress", { index: current.index, total: current.total })
          : current && t(current.step === "review" ? "step.review" : `name.${current.flow}`)}
      </p>
      {onCancel && (
        <button type="button" onClick={onCancel} className="link">
          {tChips("cancel.label")}
        </button>
      )}
    </div>
  );
}
