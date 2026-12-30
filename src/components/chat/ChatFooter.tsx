"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { DemoOptions, SessionView } from "@/lib/conversation/state";
import { ChatInput } from "./ChatInput";
import type { ChipKey } from "./chips";
import { EndOfService } from "./EndOfService";
import { FlowProgress } from "./FlowProgress";
import { QuickReplies } from "./QuickReplies";

interface ChatFooterProps {
  session: SessionView;
  demo: DemoOptions;
  pending: boolean;
  /** Na tela inicial o foco fica com quem está escolhendo, e não vai para o campo. */
  atTheDoor: boolean;
  /** O próximo passo de um roteiro em andamento. */
  guide: ReactNode;
  savedDraft: string;
  /** Muda quando a conversa acaba, e o campo esquece o que o cliente anterior escreveu nele. */
  ended: number;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
  onChip: (chip: ChipKey) => void;
  onRestart: () => void;
  onSelectPersona: (personaId: string) => void;
  onCreateAccount: () => void;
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
    // foco dele, depois deste efeito.
    const isLost = !active || active === document.body || active.matches(":disabled");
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

export function ChatFooter({
  session,
  demo,
  pending,
  atTheDoor,
  guide,
  savedDraft,
  ended,
  onDraft,
  onSend,
  onChip,
  onRestart,
  onSelectPersona,
  onCreateAccount,
}: ChatFooterProps) {
  const t = useTranslations();
  // Uma proposta respondida, ou um roteiro fechado, leva embora os botões dela sem que o estado mude.
  const stage = `${session.state} ${session.proposed_action?.id} ${Boolean(guide)}`;
  const { inputRef, regionRef } = useFocusFallback(!pending && !atTheDoor, stage);

  return (
    <div
      ref={regionRef}
      tabIndex={-1}
      // No celular o foco vem parar aqui. Sem um nome, o leitor de tela lia todos os botões de uma vez.
      role="group"
      aria-label={t(session.state === "goodbye" ? "end.title" : "composer.region")}
      // relative: um texto só para leitor de tela, que é absoluto, esticaria a página por fora daqui.
      // Celular deitado: com a letra em 200%, 60% deixavam 112 px de conversa. O resto do rodapé rola.
      className="relative max-h-[60%] shrink-0 short:max-h-[50%] overflow-y-auto border-t border-line bg-surface focus:outline-none"
    >
      {session.state === "goodbye" ? (
        <EndOfService
          signupEnabled={demo.signupEnabled}
          pending={pending}
          onRestart={onRestart}
          onCreateAccount={onCreateAccount}
        />
      ) : (
        <>
          {guide}
          {!atTheDoor && <FlowProgress state={session.state} className="px-4 pt-3 md:px-6" />}
          <QuickReplies
            session={session}
            demo={demo}
            disabled={pending}
            onChip={onChip}
            onSelectPersona={onSelectPersona}
          />
          <ChatInput
            key={ended}
            inputRef={inputRef}
            state={session.state}
            expects={session.expects}
            pending={pending}
            quiet={atTheDoor}
            notice={session.authenticated ? null : demo.notice}
            savedDraft={savedDraft}
            onDraft={onDraft}
            onSend={onSend}
          />
        </>
      )}
    </div>
  );
}
