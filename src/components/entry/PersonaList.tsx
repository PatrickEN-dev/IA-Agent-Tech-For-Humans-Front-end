"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatMoney } from "@/lib/format";
import type { DemoPersona } from "@/types/api";

const GOALS = ["denied", "review", "approved", "at_ceiling"] as const;

interface PersonaListProps {
  personas: DemoPersona[];
  disabled?: boolean;
  onSelect: (personaId: string) => void;
}

/** Os clientes de demonstração, cada um com o que ele mostra e os números que explicam por quê. */
export function PersonaList({ personas, disabled, onSelect }: PersonaListProps) {
  const t = useTranslations("persona");
  const tGoal = useTranslations("entry.goal");
  const locale = useLocale();

  return (
    <ul className="space-y-1.5">
      {personas.map((persona) => {
        const goal = GOALS.find((known) => known === persona.goal_code);
        return (
          <li key={persona.id}>
            <button
              type="button"
              aria-disabled={disabled}
              onClick={() => {
                if (!disabled) onSelect(persona.id);
              }}
              className="w-full rounded border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-navy-ink hover:bg-navy-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink aria-disabled:cursor-default aria-disabled:opacity-60"
            >
              {/* Um nome comprido quebra na coluna dele: o score fica sempre no mesmo canto. */}
              <span className="flex items-baseline justify-between gap-x-2">
                <span className="min-w-0 break-words text-sm font-medium text-ink">{persona.nome}</span>{" "}
                <span className="shrink-0 text-xs tabular-nums text-ink-muted">
                  {t("score", { score: persona.score })}
                </span>
              </span>{" "}
              {goal && <span className="mt-0.5 block text-xs text-ink">{tGoal(goal)}</span>}{" "}
              {/* No tablet a coluna é estreita, e só alguns valores caberiam lado a lado. */}
              <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs tabular-nums text-ink-muted md:max-lg:flex-col">
                <span className="whitespace-nowrap">
                  {t("limit", { value: formatMoney(persona.limite_atual, locale) })}
                </span>{" "}
                <span className="whitespace-nowrap">
                  {t("ceiling", { value: formatMoney(persona.max_limit_for_score, locale) })}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
