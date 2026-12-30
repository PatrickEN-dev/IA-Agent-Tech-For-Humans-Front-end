"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { DemoOptions, SessionView } from "@/lib/conversation/store";
import { cn } from "@/lib/utils";
import type { ActionDecision } from "@/types/api";
import { chipsFor, type ChipKey } from "./chips";

interface QuickRepliesProps {
  session: SessionView;
  demo: DemoOptions;
  /** Os botões continuam na tela enquanto a resposta não chega: sumir com eles roubava o foco. */
  disabled: boolean;
  onChip: (chip: ChipKey) => void;
  onResolveAction: (decision: ActionDecision) => void;
  onSelectPersona: (personaId: string) => void;
}

interface ChipButtonProps {
  children: ReactNode;
  subtle?: boolean;
  disabled: boolean;
  onClick: () => void;
}

function ChipButton({ children, subtle, disabled, onClick }: ChipButtonProps) {
  return (
    <button
      type="button"
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onClick();
      }}
      className={cn(
        "min-h-9 rounded border px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink aria-disabled:cursor-default aria-disabled:opacity-60",
        subtle
          ? "border-line bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
          : "border-line-strong bg-surface text-navy-ink hover:border-navy-ink hover:bg-navy-tint"
      )}
    >
      {children}
    </button>
  );
}

export function QuickReplies({
  session,
  demo,
  disabled,
  onChip,
  onResolveAction,
  onSelectPersona,
}: QuickRepliesProps) {
  const t = useTranslations("chips");
  const chips = chipsFor(session, demo.signupEnabled);
  const atTheDoor = session.state === "welcome" || session.state === "collecting_cpf";
  const personas = atTheDoor ? demo.personas : [];

  const select = (key: ChipKey) => {
    if (key === "confirm_action") onResolveAction("confirm");
    else if (key === "reject_action") onResolveAction("reject");
    else onChip(key);
  };

  if (chips.length === 0 && personas.length === 0) return null;

  return (
    // Em tela larga as entradas estão no painel lateral; no celular, esta é a única porta.
    <div
      className={cn(
        "gap-2 px-4 pt-3 md:px-6",
        personas.length > 0 ? "grid grid-cols-2" : "flex flex-wrap",
        atTheDoor && "md:hidden"
      )}
      role="group"
      aria-label={t("group")}
    >
      {personas.map((persona) => (
        <ChipButton
          key={persona.id}
          disabled={disabled}
          onClick={() => onSelectPersona(persona.id)}
        >
          {t.rich("sign_in_as", {
            name: persona.primeiro_nome,
            score: persona.score,
            hidden: (prefix) => <span className="sr-only">{prefix}</span>,
          })}
        </ChipButton>
      ))}
      {chips.map(({ key, subtle }) => (
        <ChipButton
          key={key}
          subtle={subtle}
          disabled={disabled}
          onClick={() => select(key)}
        >
          {t(`${key}.label`)}
        </ChipButton>
      ))}
    </div>
  );
}
