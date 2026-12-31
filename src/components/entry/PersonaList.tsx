"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useMoney } from "@/lib/country/CountryProvider";
import { cn } from "@/lib/utils";
import type { DemoPersona } from "@/types/api";

const GOALS = ["denied", "review", "approved", "at_ceiling"] as const;

interface ContactRowProps {
  /** O que vai no círculo: a inicial de um cliente, ou um desenho. */
  mark: ReactNode;
  name: string;
  /** A conversa é com este cliente. */
  current?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children?: ReactNode;
}

/** Uma linha da lista, como a de um contato: a linha inteira se aperta. */
export function ContactRow({
  mark,
  name,
  current,
  disabled,
  onClick,
  children,
}: ContactRowProps) {
  const t = useTranslations("persona");
  return (
    <button
      type="button"
      aria-current={current || undefined}
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onClick();
      }}
      className={cn(
        "flex min-h-16 w-full items-center gap-3.5 px-5 py-2 text-left focus-visible:outline-offset-[-3px] md:px-6",
        disabled ? "cursor-default text-ink-2" : "hover:bg-quiet"
      )}
    >
      <span
        aria-hidden="true"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-bubble font-semibold forced-colors:border"
      >
        {mark}
      </span>
      <span className="min-w-0 flex-1 text-sm text-ink-2">
        <span
          className={cn("text-base font-semibold [overflow-wrap:anywhere]", !disabled && "text-ink")}
        >
          {name}
        </span>
        {current && <span> · {t("current")}</span>}
        {children}
      </span>
    </button>
  );
}

function PersonaRow({
  persona,
  ...row
}: { persona: DemoPersona } & Pick<ContactRowProps, "current" | "disabled" | "onClick">) {
  const t = useTranslations();
  const money = useMoney(persona.country);
  const goal = GOALS.find((known) => known === persona.goal_code);

  return (
    <ContactRow {...row} mark={persona.nome.charAt(0)} name={persona.nome}>
      {goal && <span className="block">{t(`entry.goal.${goal}`)}</span>}
      <span className="block">{t("persona.limit", { amount: money(persona.limite_atual) })}</span>
    </ContactRow>
  );
}

interface PersonaListProps {
  personas: DemoPersona[];
  /** O primeiro nome de quem está dentro. */
  current: string | null;
  disabled?: boolean;
  onSelect: (persona: DemoPersona) => void;
}

/** Os clientes de demonstração, cada um com o que ele mostra e o limite de hoje. */
export function PersonaList({ personas, current, disabled, onSelect }: PersonaListProps) {
  return (
    <ul role="list">
      {personas.map((persona) => (
        <li key={persona.id}>
          <PersonaRow
            persona={persona}
            current={persona.primeiro_nome === current}
            disabled={disabled}
            onClick={() => onSelect(persona)}
          />
        </li>
      ))}
    </ul>
  );
}
