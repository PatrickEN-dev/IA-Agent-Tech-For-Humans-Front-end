"use client";

import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ChipKey } from "@/components/chat/chips";
import { scaleFor } from "@/lib/credit/amount";
import type { SimulationRequest } from "@/types/api";
import { ChoiceField } from "./ChoiceField";
import { MoneyField } from "./MoneyField";

export type Profile = NonNullable<SimulationRequest["profile"]>;

/** Ponto de partida para mexer. A tela diz que é um exemplo, e não o que o banco sabe do cliente. */
export const EXAMPLE_PROFILE: Profile = {
  renda_mensal: 4000,
  tipo_emprego: "CLT",
  despesas: 1500,
  num_dependentes: 0,
  tem_dividas: false,
};

const EMPLOYMENT: { value: Profile["tipo_emprego"]; label: ChipKey }[] = [
  { value: "CLT", label: "employment_clt" },
  { value: "PUBLICO", label: "employment_public" },
  { value: "APOSENTADO", label: "employment_retired" },
  { value: "AUTONOMO", label: "employment_self" },
  { value: "MEI", label: "employment_mei" },
  { value: "DESEMPREGADO", label: "employment_none" },
];

const MONTHLY = scaleFor(12_000);

interface InterviewFieldsProps {
  profile: Profile;
  onChange: (profile: Profile) => void;
}

/** As mesmas perguntas da entrevista do chat, com os mesmos nomes de resposta. */
export function InterviewFields({ profile, onChange }: InterviewFieldsProps) {
  const t = useTranslations("credit.simulator");
  const tChips = useTranslations("chips");
  const employmentId = useId();
  const set = (changes: Partial<Profile>) => onChange({ ...profile, ...changes });

  return (
    <div className="space-y-4">
      <MoneyField
        label={t("income")}
        value={profile.renda_mensal}
        scale={MONTHLY}
        onChange={(value) => set({ renda_mensal: value ?? 0 })}
      />
      <MoneyField
        label={t("expenses")}
        value={profile.despesas}
        scale={MONTHLY}
        onChange={(value) => set({ despesas: value ?? 0 })}
      />
      <div>
        <label htmlFor={employmentId} className="font-medium text-ink">
          {t("employment")}
        </label>
        <div className="relative mt-2">
          <select
            id={employmentId}
            value={profile.tipo_emprego}
            onChange={(event) => set({ tipo_emprego: event.target.value as Profile["tipo_emprego"] })}
            className="block h-11 w-full appearance-none rounded border border-line-control bg-surface pl-3 pr-9 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
          >
            {EMPLOYMENT.map(({ value, label }) => (
              <option key={value} value={value}>
                {tChips(`${label}.label`)}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            className="pointer-events-none absolute right-3 top-3.5 text-ink-muted"
            aria-hidden="true"
          />
        </div>
      </div>
      <ChoiceField
        label={t("dependents")}
        value={Math.min(profile.num_dependentes, 3)}
        options={[
          { value: 0, label: tChips("dependents_0.label") },
          { value: 1, label: tChips("dependents_1.label") },
          { value: 2, label: tChips("dependents_2.label") },
          { value: 3, label: t("three_or_more") },
        ]}
        onChange={(num_dependentes) => set({ num_dependentes })}
      />
      <ChoiceField
        label={t("debts")}
        value={profile.tem_dividas}
        options={[
          { value: false, label: tChips("no.label") },
          { value: true, label: tChips("yes.label") },
        ]}
        onChange={(tem_dividas) => set({ tem_dividas })}
      />
    </div>
  );
}
