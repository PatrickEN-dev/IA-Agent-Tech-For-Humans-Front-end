"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { DemoOptions, SessionView } from "@/lib/conversation/state";
import { CANCEL_ACTION } from "@/lib/conversation/selectors";
import { ChatInput } from "./ChatInput";
import { chipsFor, type ChipKey } from "./chips";
import { EndOfService } from "./EndOfService";
import { FlowProgress } from "./FlowProgress";
import { QuickReplies } from "./QuickReplies";

interface ChatFooterProps {
  session: SessionView;
  demo: DemoOptions;
  pending: boolean;
  /** Na primeira tela o foco fica com quem está escolhendo, e não vai para o campo. */
  atTheDoor: boolean;
  /** Um roteiro está entrando: as respostas prontas esperam o primeiro passo dele. */
  isEntering: boolean;
  /** A próxima fala de um roteiro. No lugar das outras respostas prontas. */
  step: ReactNode;
  /** O que um roteiro que acabou oferece, depois das respostas prontas. */
  after: ReactNode;
  limitToday: number | null;
  savedDraft: string;
  /** Muda quando a conversa acaba, e o campo esquece o que o cliente anterior escreveu nele. */
  ended: number;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
  onChip: (chip: ChipKey) => void;
  onRestart: () => void;
}

/**
 * Devolve o foco a quem o perdeu, e só a quem o perdeu.
 *
 * Um botão usado some quando a resposta chega, e o foco cai no <body>: quem navega por teclado
 * voltaria ao topo da página. Se o foco está em qualquer outro lugar, foi o cliente que o pôs
 * lá, e ele fica onde está.
 */
function useFocusFallback(settled: boolean, stage: string) {
  const inputRef = useRef<HTMLInputElement>(null);
  const regionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const active = document.activeElement;
    // Um botão que acabou de ser desabilitado ainda consta como ativo, mas o navegador já vai tirar o
    // foco dele, depois deste efeito. O cumprimento só guardou o lugar enquanto o servidor não respondia.
    const isLost =
      !active || active === document.body || active.matches(":disabled, [data-hello]");
    if (!settled || !isLost) return;

    // Em um roteiro, o que vem a seguir é o passo dele. No celular, focar o campo abriria o teclado
    // por cima da resposta.
    const nextStep = regionRef.current?.querySelector<HTMLElement>("[data-next-step]");
    const hasKeyboard = window.matchMedia("(pointer: fine)").matches;
    const target = nextStep ?? (hasKeyboard ? inputRef.current : null) ?? regionRef.current;
    target?.focus({ preventScroll: true });
  }, [settled, stage]);

  return { inputRef, regionRef };
}

const CANCELLABLE = /^signup_/;

/** O que o cliente pode fazer agora: tocar uma resposta pronta ou escrever. */
export function ChatFooter({
  session,
  demo,
  pending,
  atTheDoor,
  isEntering,
  step,
  after,
  limitToday,
  savedDraft,
  ended,
  onDraft,
  onSend,
  onChip,
  onRestart,
}: ChatFooterProps) {
  const t = useTranslations();
  // Uma proposta respondida, um roteiro fechado ou uma resposta nova leva embora os botões dela sem que o
  // estado mude. E os botões podem sair um instante depois do fim da espera, quando ninguém mais olhava.
  const replies = chipsFor(session, demo.signupEnabled).map(({ key }) => key);
  const stage = `${session.state} ${session.proposed_action?.id} ${Boolean(step)} ${replies}`;
  const { inputRef, regionRef } = useFocusFallback(!pending && !atTheDoor && !isEntering, stage);
  const canCancel =
    CANCELLABLE.test(session.state) || session.available_actions.includes(CANCEL_ACTION);

  return (
    <div
      ref={regionRef}
      tabIndex={-1}
      // No celular o foco vem parar aqui. Sem um nome, o leitor de tela lia todos os botões de uma vez.
      role="group"
      aria-label={t(session.state === "goodbye" ? "end.title" : "composer.region")}
      // Sem contorno de foco: ela só o recebe do código, e nada nela se aperta.
      className="relative shrink-0 px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-1.5 focus-visible:outline-none md:pb-[1.125rem] short:pb-2"
    >
      {session.state === "goodbye" ? (
        <EndOfService pending={pending} onRestart={onRestart} />
      ) : (
        <>
          {!atTheDoor && !isEntering && (
            // Rolam as respostas, e nunca o campo. A folga em volta é a do contorno do foco.
            <div className="-mx-1 -mt-1 max-h-[calc(var(--visible-height,100dvh)*0.35)] overflow-y-auto px-1 pt-1">
              <FlowProgress state={session.state} onCancel={canCancel ? () => onChip("cancel") : null} />
              {step ? (
                <div className="flex justify-end pb-2.5 pt-0.5">{step}</div>
              ) : (
                <QuickReplies
                  session={session}
                  signupEnabled={demo.signupEnabled}
                  disabled={pending}
                  onChip={onChip}
                >
                  {after}
                </QuickReplies>
              )}
            </div>
          )}
          <ChatInput
            key={ended}
            inputRef={inputRef}
            session={session}
            pending={pending}
            atTheDoor={atTheDoor}
            isDemo={demo.enabled}
            limitToday={limitToday}
            savedDraft={savedDraft}
            onDraft={onDraft}
            onSend={onSend}
          />
        </>
      )}
    </div>
  );
}
