"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AgentAccessSheet } from "@/components/account/AgentAccessSheet";
import { AgentAccessTeaser } from "@/components/account/AgentAccessTeaser";
import { YourData } from "@/components/account/YourData";
import { EntryPanel } from "@/components/entry/EntryPanel";
import { ScenarioPicker } from "@/components/entry/ScenarioPicker";
import { SceneGuide } from "@/components/entry/SceneGuide";
import { Sheet } from "@/components/ui/Sheet";
import { useAgentAccess } from "@/hooks/useAgentAccess";
import { useChat } from "@/hooks/useChat";
import { useLiveConversation } from "@/hooks/useLiveConversation";
import { useScenes } from "@/hooks/useScenes";
import { openCaseOf } from "@/lib/conversation/merge";
import {
  connectionOf,
  hasTrace,
  isAtTheDoor,
  lastDecisionOf,
  lastProtocolOf,
} from "@/lib/conversation/selectors";
import type { SessionView } from "@/lib/conversation/store";
import { proposalFor } from "@/lib/credit/proposals";
import { cn } from "@/lib/utils";
import { AnswerCards } from "./AnswerCards";
import { ChatFooter } from "./ChatFooter";
import { ChatHeader } from "./ChatHeader";
import { ChatMessages } from "./ChatMessages";
import { SessionPanel } from "./SessionPanel";

/** O que o campo mostra enquanto a primeira sessão não abre: a pergunta que ela sempre faz. */
const OPENING = { state: "collecting_cpf", expects: "cpf" } as const;

export function ChatContainer() {
  const t = useTranslations("conversation");
  const tPanel = useTranslations("panel");
  const chat = useChat();
  const { state } = chat;
  const { session, demo, messages, pending, phase } = state;
  const connection = connectionOf(state);
  const atTheDoor = isAtTheDoor(state);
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

  const scenes = useScenes(state);
  const { progress } = scenes;
  const lastAnswer = messages.findLast((message) => message.role === "assistant");
  // Com um roteiro aberto, o menu de serviços só disputaria a atenção (e a altura) com ele.
  const guiding = progress && session.state === "authenticated";
  const footerSession: SessionView = {
    ...session,
    ...(phase !== "ready" && OPENING),
    ...(guiding && { available_actions: [] }),
  };

  const retry = () => (phase === "failed" ? chat.retryOpening() : chat.retryDemo());

  return (
    <div className="flex h-[100dvh] flex-col">
      <ChatHeader
        connection={connection}
        customerName={session.authenticated ? session.user_name : null}
        onEndService={session.authenticated ? chat.restart : null}
        hasTrace={hasTrace(messages)}
        onOpenPanel={() => setSheet("panel")}
      />

      <div
        // Escondida até o React chegar, se há uma conversa a retomar (ver public/theme.js).
        data-first-screen={atTheDoor || undefined}
        className="mx-auto flex w-full max-w-6xl flex-1 gap-4 overflow-hidden md:p-4"
      >
        <main
          className={cn(
            "flex min-w-0 flex-1 flex-col overflow-hidden bg-surface md:rounded md:border md:border-line",
            // No celular a tela inicial é uma página, e o campo vem no fim dela: preso embaixo, ele
            // deixava à vista um roteiro só.
            atTheDoor && "max-md:overflow-y-auto"
          )}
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
            intro={
              atTheDoor && (
                <ScenarioPicker
                  chat={state}
                  queued={scenes.queued}
                  onChoose={(id) => {
                    scenes.choose(id);
                    // Escolher depois de uma falha é também pedir uma nova tentativa.
                    if (phase === "failed" || state.demoStatus === "failed") retry();
                  }}
                  onSelectPersona={chat.loginAsPersona}
                  onRetry={retry}
                />
              )
            }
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
          {(phase === "ready" || (atTheDoor && phase === "connecting")) && (
            <ChatFooter
              session={footerSession}
              // Na tela inicial os clientes já estão na lista, acima ou ao lado.
              demo={atTheDoor ? { ...demo, personas: [] } : demo}
              pending={pending}
              // Enquanto um roteiro entra, o foco espera pelo botão do primeiro passo.
              atTheDoor={atTheDoor || scenes.queued !== null}
              guide={
                progress && (
                  <SceneGuide
                    progress={progress}
                    hasEvidence={Boolean(
                      progress.id === "cost" ? lastAnswer?.trace : lastProtocolOf(messages)
                    )}
                    onSend={scenes.sendStep}
                    onLeave={scenes.leave}
                    onAnother={chat.restart}
                  />
                )
              }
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
          {atTheDoor ? (
            <EntryPanel
              chat={state}
              onSelectPersona={chat.loginAsPersona}
              onCreateAccount={chat.startSignup}
            />
          ) : (
            panel(false)
          )}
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
