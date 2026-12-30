"use client";

import { useTranslations } from "next-intl";
import { EntryPanel } from "@/components/entry/EntryPanel";
import { ScenarioPicker } from "@/components/entry/ScenarioPicker";
import { SceneGuide } from "@/components/entry/SceneGuide";
import { useChat } from "@/hooks/useChat";
import { useScenes } from "@/hooks/useScenes";
import { connectionOf, isAtTheDoor, lastProtocolOf } from "@/lib/conversation/selectors";
import type { SessionView } from "@/lib/conversation/store";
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
  const chat = useChat();
  const { state } = chat;
  const { session, demo, messages, pending, phase } = state;
  const connection = connectionOf(state);
  const atTheDoor = isAtTheDoor(state);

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
              onResolveAction={chat.resolveAction}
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
            <SessionPanel
              connection={connection}
              session={session}
              demo={demo}
              lastProtocol={lastProtocolOf(messages)}
              pending={pending}
              onChip={chat.sendChip}
              onSelectPersona={chat.loginAsPersona}
              onCreateAccount={chat.startSignup}
            />
          )}
        </div>
      </div>
    </div>
  );
}
