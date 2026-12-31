"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { ConversationState } from "@/lib/conversation/state";
import type { Country } from "@/types/api";
import { CountryControl } from "./CountryControl";
import { CreateAccountButton } from "./CreateAccountButton";
import { PersonaList } from "./PersonaList";

interface ExploreProps {
  chat: ConversationState;
  onSelect: (personaId: string) => void;
  onCreateAccount: () => void;
  onChooseCountry: (country: Country) => void;
}

/** A última opção: entrar como qualquer cliente, ou com uma conta própria, sem roteiro. */
export function Explore({ chat, onSelect, onCreateAccount, onChooseCountry }: ExploreProps) {
  const t = useTranslations("entry.explore");
  const { demo, demoStatus, phase, pending, ended } = chat;
  // A lista e a sessão são pedidas juntas, e sem a sessão aberta não há onde entrar: a lista espera por
  // ela. Entre um atendimento e o próximo ela continua na tela, apagada, em vez de sumir e voltar.
  const isReady =
    demoStatus === "ready" && (phase === "ready" || (ended > 0 && phase !== "failed"));
  const hasFailed = demoStatus === "failed" || phase === "failed";
  // A lista do outro país leva um instante para chegar, e o lugar da antiga fica guardado. Sem ele a página
  // encolhia no celular, e o controle fugia do dedo.
  const listRef = useRef<HTMLDivElement>(null);
  const [keptHeight, setKeptHeight] = useState(0);

  return (
    <section>
      <h2 className="text-xl font-bold [word-spacing:0]">{t("title")}</h2>
      <CountryControl
        onChoose={(country) => {
          setKeptHeight(listRef.current!.offsetHeight);
          onChooseCountry(country);
        }}
      />
      <div ref={listRef} style={isReady || hasFailed ? undefined : { minHeight: keptHeight }}>
        <p className="text-pretty text-sm text-ink-2">
          {t(isReady ? "text" : hasFailed ? "missing" : "waiting")}
        </p>
        {isReady && demo.personas.length > 0 && (
          <div className="mt-3.5">
            <PersonaList
              personas={demo.personas}
              disabled={pending || phase !== "ready"}
              onSelect={onSelect}
            />
          </div>
        )}
      </div>
      {demo.signupEnabled && <CreateAccountButton disabled={pending} onClick={onCreateAccount} />}
    </section>
  );
}
