"use client";

import { useTranslations } from "next-intl";
import { CreateAccountButton } from "@/components/entry/CreateAccountButton";
import { PersonaList } from "@/components/entry/PersonaList";
import type { DemoPersona } from "@/types/api";

interface PersonaPickerProps {
  personas: DemoPersona[];
  signupEnabled: boolean;
  disabled?: boolean;
  onSelect: (personaId: string) => void;
  onCreateAccount: () => void;
}

/**
 * Seletor de clientes de demonstração.
 *
 * Existe porque o app pede um CPF que o visitante não tem como conhecer. Sem isto, quem abre a
 * demo digita o próprio CPF, recebe "não encontrado" três vezes e vai embora. Cada persona
 * mostra score e limite justamente para o visitante escolher o cenário que quer ver: quem tem
 * aumento negado, quem cai em análise manual, quem é aprovado.
 */
export function PersonaPicker({
  personas,
  signupEnabled,
  disabled,
  onSelect,
  onCreateAccount,
}: PersonaPickerProps) {
  const t = useTranslations("persona");
  if (personas.length === 0 && !signupEnabled) return null;

  return (
    <section aria-label={t("region")}>
      <h2 className="text-sm font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">{t("intro")}</p>

      <div className="mt-2">
        <PersonaList personas={personas} disabled={disabled} onSelect={onSelect} />
      </div>

      {signupEnabled && <CreateAccountButton disabled={disabled} onClick={onCreateAccount} />}
    </section>
  );
}
