"use client";

import { useTranslations } from "next-intl";
import type { ConversationState } from "@/lib/conversation/store";
import { CreateAccountButton } from "./CreateAccountButton";
import { Explore } from "./Explore";
import { ProjectSection } from "./ProjectLinks";

interface EntryPanelProps {
  chat: ConversationState;
  onSelectPersona: (personaId: string) => void;
  onCreateAccount: () => void;
}

/** A coluna ao lado dos roteiros. O resumo do atendimento entra no lugar dela depois do login. */
export function EntryPanel({ chat, onSelectPersona, onCreateAccount }: EntryPanelProps) {
  const tPersona = useTranslations("persona");
  const tPanel = useTranslations("panel");

  return (
    <aside
      aria-label={tPersona("region")}
      className="divide-y divide-line rounded border border-line bg-surface"
    >
      <div className="px-4 py-3">
        <Explore chat={chat} onSelect={onSelectPersona} />
        {chat.demo.signupEnabled && (
          <CreateAccountButton disabled={chat.pending} onClick={onCreateAccount} />
        )}
      </div>
      <ProjectSection />
      <section className="px-4 py-3 text-xs leading-relaxed text-ink-muted">
        <h2 className="font-medium text-ink">{tPanel("safety")}</h2>
        <p className="mt-1">{tPanel("safety_text")}</p>
      </section>
    </aside>
  );
}
