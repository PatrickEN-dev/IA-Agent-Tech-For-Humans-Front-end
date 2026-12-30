"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AgentAccessSheet } from "@/components/account/AgentAccessSheet";
import { AgentAccessTeaser } from "@/components/account/AgentAccessTeaser";
import { YourData } from "@/components/account/YourData";
import { Sheet } from "@/components/ui/Sheet";
import { useAgentAccess } from "@/hooks/useAgentAccess";
import { useChat } from "@/hooks/useChat";
import { useLiveConversation } from "@/hooks/useLiveConversation";
import { openCaseOf } from "@/lib/conversation/merge";
import {
  connectionOf,
  hasTrace,
  lastDecisionOf,
  lastProtocolOf,
} from "@/lib/conversation/selectors";
import { proposalFor } from "@/lib/credit/proposals";
import { AnswerCards } from "./AnswerCards";
import { ChatFooter } from "./ChatFooter";
import { ChatHeader } from "./ChatHeader";
import { ChatMessages } from "./ChatMessages";
import { SessionPanel } from "./SessionPanel";

export function ChatContainer() {
  const t = useTranslations("conversation");
  const tPanel = useTranslations("panel");
  const chat = useChat();
  const { state } = chat;
  const { session, demo, messages, pending, phase } = state;
  const connection = connectionOf(state);
  // Depois da despedida a sessão ainda tem id, mas já não tem cliente.
  const customer =
    session.authenticated && session.session_id
      ? {
          sessionId: session.session_id,
          limitToday: lastDecisionOf(messages)?.limit_after ?? 0,
          onChange: chat.updateDecision,
        }
      : null;

  const [sheet, setSheet] = useState<"panel" | "agent" | null>(null);
  const agent = useAgentAccess(session);
  const openCase = openCaseOf(messages);
  // Só na demonstração o visitante pode ser o analista: fora dela a mesa responde que não existe.
  const hasDesk = session.account !== null || demo.personas.length > 0;
  // Enquanto o analista ou um agente de fora pode agir, a conversa muda sem o cliente falar.
  const isLive = openCase !== null || agent.active;
  useLiveConversation(isLive ? session.session_id : null, async () => {
    const [sessionExists] = await Promise.all([
      chat.refresh(),
      sheet === "agent" && agent.reload(),
    ]);
    return sessionExists;
  });

  const panel = (embedded: boolean) => {
    /** No celular o painel cobre a conversa: usar algo dele fecha a janela, para ver o resultado. */
    const then =
      <Args extends unknown[]>(action: (...args: Args) => void) =>
      (...args: Args) => {
        if (embedded) setSheet(null);
        action(...args);
      };
    return (
      <SessionPanel
        connection={connection}
        session={session}
        demo={demo}
        lastProtocol={lastProtocolOf(messages)}
        pending={pending}
        embedded={embedded}
        onChip={then(chat.sendChip)}
        onSelectPersona={then(chat.loginAsPersona)}
        onCreateAccount={then(chat.startSignup)}
      >
        <YourData
          session={session}
          pending={pending}
          // A cópia nova não tem os acessos da antiga, e o id da sessão pode continuar o mesmo.
          onReset={then(() => void chat.resetDemo().then(agent.reload))}
          onDeleted={chat.startAfresh}
        />
        {agent.access && (
          <AgentAccessTeaser active={agent.active} onOpen={() => setSheet("agent")} />
        )}
      </SessionPanel>
    );
  };

  return (
    <div className="flex h-[100dvh] flex-col">
      <ChatHeader
        connection={connection}
        customerName={session.authenticated ? session.user_name : null}
        onEndService={session.authenticated ? chat.restart : null}
        hasTrace={hasTrace(messages)}
        onOpenPanel={() => setSheet("panel")}
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-4 overflow-hidden md:p-4">
        <main
          className="flex min-w-0 flex-1 flex-col overflow-hidden bg-surface md:rounded md:border md:border-line"
          aria-label={t("region")}
        >
          <h1 className="sr-only">{t("heading")}</h1>
          <ChatMessages
            messages={messages}
            phase={phase}
            pending={pending}
            slow={state.slow}
            failure={state.failure}
            customerName={session.user_name}
            onRetryOpening={chat.retryOpening}
            onStartOver={session.session_id ? chat.restart : null}
            onRetryMessage={chat.retryMessage}
            renderCards={(message) => (
              <AnswerCards
                message={message}
                isLatest={message === messages.at(-1)}
                disabled={pending}
                onChip={chat.sendChip}
                credit={{
                  proposal: proposalFor(message, state),
                  onResolve: chat.resolveAction,
                  customer,
                }}
                openCase={hasDesk ? openCase : null}
              />
            )}
          />
          {phase === "ready" && (
            <ChatFooter
              session={session}
              demo={demo}
              pending={pending}
              savedDraft={chat.savedDraft}
              onDraft={chat.saveDraft}
              onSend={chat.send}
              onChip={chat.sendChip}
              onRestart={chat.restart}
              onSelectPersona={chat.loginAsPersona}
              onCreateAccount={chat.startSignup}
            />
          )}
        </main>

        {/* Com rolagem própria: em um notebook de 650 px de altura o painel não cabe inteiro. */}
        <div className="hidden w-[280px] shrink-0 overflow-y-auto md:block lg:w-[300px]">
          {panel(false)}
        </div>
      </div>

      {sheet === "panel" && (
        <Sheet title={tPanel("title")} narrowOnly onClose={() => setSheet(null)}>
          {panel(true)}
        </Sheet>
      )}
      {sheet === "agent" && (
        <AgentAccessSheet
          agent={agent}
          proposal={session.proposed_action}
          onClose={() => {
            agent.forgetToken();
            setSheet(null);
          }}
        />
      )}
    </div>
  );
}
