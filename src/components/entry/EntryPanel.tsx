"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ProjectSection } from "@/components/site/ProjectLinks";
import type { ConversationState } from "@/lib/conversation/store";
import { cn } from "@/lib/utils";
import { CreateAccountButton } from "./CreateAccountButton";
import { Explore } from "./Explore";

interface EntryPanelProps {
  chat: ConversationState;
  onSelectPersona: (personaId: string) => void;
  onCreateAccount: () => void;
  /** No menu do celular. Os clientes ficam de fora: lá a lista já está na própria tela. */
  embedded?: boolean;
  children?: ReactNode;
}

/** A coluna ao lado dos roteiros. O resumo do atendimento entra no lugar dela depois do login. */
export function EntryPanel({
  chat,
  onSelectPersona,
  onCreateAccount,
  embedded,
  children,
}: EntryPanelProps) {
  const tPersona = useTranslations("persona");
  const tPanel = useTranslations("panel");
  const tProject = useTranslations("entry.project");

  return (
    <aside
      aria-label={embedded ? tProject("title") : tPersona("region")}
      className={cn(
        "divide-y divide-line bg-surface",
        // No menu, cada seção de fora já traz a própria linha.
        embedded ? "[&>*]:border-b-0" : "rounded border border-line"
      )}
    >
      {!embedded && (
        <div className="px-4 py-3">
          <Explore chat={chat} onSelect={onSelectPersona} />
          {chat.demo.signupEnabled && (
            <CreateAccountButton disabled={chat.pending} onClick={onCreateAccount} />
          )}
        </div>
      )}
      {children}
      <ProjectSection />
      <section className="px-4 py-3 text-xs leading-relaxed text-ink-muted">
        <h2 className="font-medium text-ink">{tPanel("safety")}</h2>
        <p className="mt-1">{tPanel("safety_text")}</p>
      </section>
    </aside>
  );
}
