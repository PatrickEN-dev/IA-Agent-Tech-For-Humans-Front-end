"use client";

import { useRef, useState } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useFocusHandover } from "@/hooks/useFocusHandover";
import type { Failure } from "@/lib/conversation/failure";
import { hasBegun } from "@/lib/conversation/selectors";
import type { ConversationState } from "@/lib/conversation/state";
import type { Country, DemoPersona } from "@/types/api";
import { CountryControl } from "./CountryControl";
import { ContactRow, PersonaList } from "./PersonaList";

interface PersonaSheetProps {
  chat: ConversationState;
  /** O primeiro nome de quem está dentro. */
  current: string | null;
  /** Quem chama fecha a janela, nesta e em `onCreateAccount`: `onClose` é só de quem desistiu de escolher. */
  onSelect: (persona: DemoPersona) => void;
  onCreateAccount: () => void;
  onChooseCountry: (country: Country) => void;
  onRetry: () => void;
  onClose: () => void;
}

function Missing({ failure, onRetry }: { failure: Failure | null; onRetry?: () => void }) {
  const t = useTranslations();
  const failureText = useFailureText();
  const ref = useRef<HTMLDivElement>(null);
  useFocusHandover(ref);

  return (
    <div ref={ref} role="alert" className="px-5 py-3 md:px-6">
      <p className="font-semibold text-fail">
        {failure ? failureText(failure) : t("entry.explore.missing")}
      </p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-3">
          {t("conversation.try_again")}
        </Button>
      )}
    </div>
  );
}

/** Escolher cliente: uma lista de contatos, os do país escolhido no alto. */
export function PersonaSheet({
  chat,
  current,
  onSelect,
  onCreateAccount,
  onChooseCountry,
  onRetry,
  onClose,
}: PersonaSheetProps) {
  const t = useTranslations();
  const { demo, demoStatus, phase, pending, ended, failure, session } = chat;
  // A lista e a sessão são pedidas juntas, e sem a sessão aberta não há onde entrar: a lista espera por
  // ela. Entre um atendimento e o próximo ela continua na tela, apagada, em vez de sumir e voltar.
  const isReady =
    demoStatus === "ready" && (phase === "ready" || (ended > 0 && phase !== "failed"));
  const hasFailed = demoStatus === "failed" || phase === "failed";
  const disabled = pending || phase !== "ready";
  // Uma conta criada aqui pode ter o mesmo primeiro nome de um cliente da lista.
  const inside = session.account === "signup" ? null : current;

  // A lista do outro país leva um instante para chegar, e o lugar da antiga fica guardado. Sem ele a folha
  // encolhia no celular, e o controle fugia do dedo.
  const listRef = useRef<HTMLDivElement>(null);
  const [keptHeight, setKeptHeight] = useState(0);

  return (
    <Sheet title={t("persona.title")} onClose={onClose}>
      {/* Depois que alguém entra ou escreve, o país é o da conta, e o store recusaria a troca. */}
      {!hasBegun(chat) && (
        <CountryControl
          onChoose={(country) => {
            setKeptHeight(listRef.current!.offsetHeight);
            onChooseCountry(country);
          }}
        />
      )}
      <div
        ref={listRef}
        aria-busy={!isReady && !hasFailed}
        style={isReady || hasFailed ? undefined : { minHeight: keptHeight }}
      >
        {isReady ? (
          <PersonaList
            personas={demo.personas}
            current={inside}
            disabled={disabled}
            onSelect={(persona) => {
              if (persona.primeiro_nome === inside) onClose();
              else onSelect(persona);
            }}
          />
        ) : hasFailed || demoStatus === "off" ? (
          <Missing failure={failure} onRetry={hasFailed ? onRetry : undefined} />
        ) : (
          <p className="px-5 py-3 text-ink-2 md:px-6">{t("entry.explore.waiting")}</p>
        )}
      </div>
      {demo.signupEnabled && (
        <div className="mt-2 border-t border-line py-2">
          <ContactRow
            mark={<Plus size={20} />}
            name={t("persona.create_account")}
            disabled={disabled}
            onClick={onCreateAccount}
          />
        </div>
      )}
    </Sheet>
  );
}
