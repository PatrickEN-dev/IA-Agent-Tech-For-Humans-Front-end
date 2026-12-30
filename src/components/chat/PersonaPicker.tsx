"use client";

import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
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

      {signupEnabled && (
        <button
          type="button"
          disabled={disabled}
          onClick={onCreateAccount}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded border border-dashed border-line-strong px-3 py-2 text-sm font-medium text-navy-ink transition-colors hover:border-navy-ink hover:bg-navy-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink disabled:cursor-not-allowed disabled:opacity-60"
        >
          <UserPlus size={13} aria-hidden="true" />
          {t("create_account")}
        </button>
      )}
    </section>
  );
}
