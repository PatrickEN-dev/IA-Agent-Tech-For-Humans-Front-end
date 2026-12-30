"use client";

import { useTranslations } from "next-intl";
import type { ConversationState } from "@/lib/conversation/store";
import { PersonaList } from "./PersonaList";

interface ExploreProps {
  chat: ConversationState;
  onSelect: (personaId: string) => void;
  className?: string;
}

/** A última opção: entrar como qualquer cliente, sem roteiro. */
export function Explore({ chat, onSelect, className }: ExploreProps) {
  const t = useTranslations("entry.explore");
  const { demo, demoStatus, phase, pending } = chat;

  return (
    <section className={className}>
      <h2 className="text-sm font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-muted md:text-xs md:leading-relaxed">
        {demoStatus === "ready"
          ? t("text")
          : t(demoStatus === "failed" || phase === "failed" ? "missing" : "waiting")}
      </p>
      {demo.personas.length > 0 && (
        <div className="mt-2.5">
          <PersonaList personas={demo.personas} disabled={pending} onSelect={onSelect} />
        </div>
      )}
    </section>
  );
}
