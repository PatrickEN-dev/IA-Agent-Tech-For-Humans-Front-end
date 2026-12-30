"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { DemoOptions, SessionView } from "@/lib/conversation/state";
import { cn } from "@/lib/utils";
import { chipsFor, type ChipKey } from "./chips";

interface QuickRepliesProps {
  session: SessionView;
  demo: DemoOptions;
  /** Os botões continuam na tela enquanto a resposta não chega: sumir com eles roubava o foco. */
  disabled: boolean;
  onChip: (chip: ChipKey) => void;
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
        // A área invisível em volta completa os 44 px do toque, no espaço que já separa os botões.
        "relative min-h-9 rounded border px-3 after:absolute after:-inset-x-px after:-inset-y-1 short:shrink-0 short:whitespace-nowrap py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink aria-disabled:cursor-default aria-disabled:opacity-60",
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
  onSelectPersona,
}: QuickRepliesProps) {
  const t = useTranslations("chips");
  const chips = chipsFor(session, demo.signupEnabled);
  const atTheDoor = session.state === "welcome" || session.state === "collecting_cpf";
  const personas = atTheDoor ? demo.personas : [];

  if (chips.length === 0 && personas.length === 0) return null;

  return (
    // Em tela larga as entradas estão no painel lateral; no celular, esta é a única porta.
    <div
      className={cn(
        "gap-2 px-4 pt-3 md:px-6",
        personas.length > 0
          ? "grid grid-cols-2"
          : // Com pouca altura, uma linha só, que rola para o lado: três linhas de botões deixavam à
            // vista uma frase da conversa. O respiro embaixo é o do contorno do foco, que seria cortado.
            "flex flex-wrap short:flex-nowrap short:overflow-x-auto short:pb-1 short:pt-2 short:[scrollbar-width:none]",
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
          onClick={() => onChip(key)}
        >
          {t(`${key}.label`)}
        </ChipButton>
      ))}
    </div>
  );
}
