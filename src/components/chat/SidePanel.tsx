"use client";

import type { ReactNode } from "react";
import { AgentAccessTeaser } from "@/components/account/AgentAccessTeaser";
import { YourData } from "@/components/account/YourData";
import { EntryPanel } from "@/components/entry/EntryPanel";
import type { AgentAccessControl } from "@/hooks/useAgentAccess";
import type { Chat } from "@/hooks/useChat";
import { connectionOf, isAtTheDoor, lastProtocolOf } from "@/lib/conversation/selectors";
import { SessionPanel } from "./SessionPanel";

export interface SidePanelProps {
  chat: Chat;
  agent: AgentAccessControl;
  onOpenAgent: () => void;
  /** Chamado depois que o servidor apagou os dados do visitante. */
  onDeleted: () => Promise<void>;
  /** Dentro do menu do celular, que já tem o título. */
  embedded?: boolean;
  /** Chamado antes de qualquer ação do painel que muda a conversa. */
  onUse?: () => void;
  /** O que mais o menu do celular mostra. */
  children?: ReactNode;
}

/** O que fica ao lado da conversa: a apresentação antes do login, e o atendimento depois dele. */
export function SidePanel({
  chat,
  agent,
  onOpenAgent,
  onDeleted,
  embedded,
  onUse,
  children,
}: SidePanelProps) {
  const { state } = chat;
  const { session, demo, messages, pending } = state;

  const use =
    <Args extends unknown[]>(action: (...args: Args) => void) =>
    (...args: Args) => {
      onUse?.();
      action(...args);
    };
  const onSelectPersona = use(chat.loginAsPersona);
  const onCreateAccount = use(chat.startSignup);

  if (isAtTheDoor(state)) {
    return (
      <EntryPanel
        chat={state}
        embedded={embedded}
        onSelectPersona={onSelectPersona}
        onCreateAccount={onCreateAccount}
        onChooseCountry={chat.chooseCountry}
      >
        {children}
      </EntryPanel>
    );
  }

  return (
    <SessionPanel
      connection={connectionOf(state)}
      session={session}
      demo={demo}
      lastProtocol={lastProtocolOf(messages)}
      pending={pending}
      embedded={embedded}
      onChip={use(chat.sendChip)}
      onSelectPersona={onSelectPersona}
      onCreateAccount={onCreateAccount}
    >
      <YourData
        session={session}
        pending={pending}
        // A cópia nova não tem os acessos da antiga, e o id da sessão pode continuar o mesmo.
        onReset={use(() => void chat.resetDemo().then(agent.reload))}
        onDeleted={() => {
          onUse?.();
          return onDeleted();
        }}
      />
      {agent.access && <AgentAccessTeaser active={agent.active} onOpen={onOpenAgent} />}
      {children}
    </SessionPanel>
  );
}
