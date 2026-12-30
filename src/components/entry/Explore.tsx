"use client";

import { useTranslations } from "next-intl";
import type { ConversationState } from "@/lib/conversation/state";
import { PersonaList } from "./PersonaList";

interface ExploreProps {
  chat: ConversationState;
  onSelect: (personaId: string) => void;
  className?: string;
}

/** A última opção: entrar como qualquer cliente, sem roteiro. */
export function Explore({ chat, onSelect, className }: ExploreProps) {
  const t = useTranslations("entry.explore");
  const { demo, demoStatus, phase, pending, ended } = chat;
  // A lista e a sessão são pedidas juntas, e sem a sessão aberta não há onde entrar: a lista espera por
  // ela. Entre um atendimento e o próximo ela continua na tela, apagada, em vez de sumir e voltar.
  const isReady =
    demoStatus === "ready" && (phase === "ready" || (ended > 0 && phase !== "failed"));

  return (
    <section className={className}>
      <h2 className="text-sm font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-muted md:text-xs md:leading-relaxed">
        {isReady
          ? t("text")
          : t(demoStatus === "failed" || phase === "failed" ? "missing" : "waiting")}
      </p>
      {isReady && demo.personas.length > 0 && (
        <div className="mt-2.5">
          <PersonaList personas={demo.personas} disabled={pending || phase !== "ready"} onSelect={onSelect} />
        </div>
      )}
    </section>
  );
}
