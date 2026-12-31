"use client";

import { useTranslations } from "next-intl";
import { useCountry } from "@/lib/country/CountryProvider";
import { COUNTRIES } from "@/lib/country/table";
import { scaleFor } from "@/lib/credit/amount";
import type { Country, SimulationRequest } from "@/types/api";
import { ChoiceField } from "./ChoiceField";
import { MoneyField } from "./MoneyField";

export type Profile = NonNullable<SimulationRequest["profile"]>;

/** Ponto de partida para mexer. A tela diz que é um exemplo, e não o que o banco sabe do cliente. */
export function exampleProfile(country: Country): Profile {
  const { asksDependents, employment } = COUNTRIES[country];
  return {
    renda_mensal: 4000,
    tipo_emprego: employment[0].code,
    despesas: 1500,
    ...(asksDependents && { num_dependentes: 0 }),
    tem_dividas: false,
  };
}

const MONTHLY = scaleFor(12_000);

interface InterviewFieldsProps {
  profile: Profile;
  onChange: (profile: Profile) => void;
}

/** As mesmas perguntas da entrevista do chat no país da conta, com os mesmos nomes de resposta. */
export function InterviewFields({ profile, onChange }: InterviewFieldsProps) {
  const t = useTranslations("credit.simulator");
  const tChips = useTranslations("chips");
  const { employment } = COUNTRIES[useCountry()];
  const set = (changes: Partial<Profile>) => onChange({ ...profile, ...changes });

  return (
    <div className="space-y-5">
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
      <ChoiceField
        label={t("employment")}
        value={profile.tipo_emprego}
        options={employment.map(({ code, text }) => ({ value: code, label: tChips(`${text}.label`) }))}
        onChange={(tipo_emprego) => set({ tipo_emprego })}
      />
      {/* Ausente em um país que não pergunta. */}
      {profile.num_dependentes !== undefined && (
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
      )}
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
