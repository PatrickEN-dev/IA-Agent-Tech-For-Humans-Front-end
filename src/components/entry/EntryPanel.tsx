"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ProjectSection } from "@/components/site/ProjectLinks";
import type { ConversationState } from "@/lib/conversation/state";
import type { Country } from "@/types/api";
import { Explore } from "./Explore";

interface EntryPanelProps {
  chat: ConversationState;
  onSelectPersona: (personaId: string) => void;
  onCreateAccount: () => void;
  onChooseCountry: (country: Country) => void;
  /** No menu do celular. Os clientes ficam de fora: lá a lista já está na própria tela. */
  embedded?: boolean;
  children?: ReactNode;
}

/** A coluna ao lado dos roteiros. O resumo do atendimento entra no lugar dela depois do login. */
export function EntryPanel({
  chat,
  onSelectPersona,
  onCreateAccount,
  onChooseCountry,
  embedded,
  children,
}: EntryPanelProps) {
  const tPersona = useTranslations("persona");
  const tProject = useTranslations("entry.project");

  return (
    <aside
      aria-label={embedded ? tProject("title") : tPersona("region")}
      className="flex flex-col gap-7"
    >
      {!embedded && (
        <Explore
          chat={chat}
          onSelect={onSelectPersona}
          onCreateAccount={onCreateAccount}
          onChooseCountry={onChooseCountry}
        />
      )}
      {children}
      <ProjectSection embedded={embedded} />
    </aside>
  );
}
