"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AgentAccessSheet } from "@/components/account/AgentAccessSheet";
import { DeletedNotice } from "@/components/account/DeletedNotice";
import { ScenarioPicker } from "@/components/entry/ScenarioPicker";
import { SceneGuide } from "@/components/entry/SceneGuide";
import { useAgentAccess } from "@/hooks/useAgentAccess";
import { useChat } from "@/hooks/useChat";
import { useLiveConversation } from "@/hooks/useLiveConversation";
import { useScenes } from "@/hooks/useScenes";
import { useVisibleHeight } from "@/hooks/useVisibleHeight";
import { openCaseOf } from "@/lib/conversation/merge";
import {
  connectionOf,
  hasTrace as anyTrace,
  isAtTheDoor,
  lastDecisionOf,
} from "@/lib/conversation/selectors";
import type { SessionView } from "@/lib/conversation/state";
import { proposalFor } from "@/lib/credit/proposals";
import { readableTrace } from "@/lib/demo/trace";
import { ignoreSecondClick } from "@/lib/doubleClick";
import { cn } from "@/lib/utils";
import { AnswerCards } from "./AnswerCards";
import { ChatFooter } from "./ChatFooter";
import { ChatHeader } from "./ChatHeader";
import { ChatMenu } from "./ChatMenu";
import { ChatMessages } from "./ChatMessages";
import { SidePanel } from "./SidePanel";

/** O que o campo mostra enquanto a primeira sessão não abre: a pergunta que ela sempre faz. */
const OPENING = { state: "collecting_cpf", expects: "cpf" } as const;

export function ChatContainer() {
  const t = useTranslations("conversation");
  const chat = useChat();
  useVisibleHeight();
  const { state } = chat;
  const { session, demo, messages, pending, phase } = state;
  const atTheDoor = isAtTheDoor(state);
  const lastDecision = lastDecisionOf(messages);
  // Na tela inicial a conversa ainda não aparece, e os bastidores dela também não.
  const hasTrace = !atTheDoor && anyTrace(messages);
  const openCase = openCaseOf(messages);
  // Depois da despedida a sessão ainda tem id, mas já não tem cliente.
  const customer =
    session.authenticated && session.session_id
      ? {
          sessionId: session.session_id,
          limitToday: lastDecision?.limit_after ?? 0,
          hasOpenCase: openCase !== null,
          onChange: chat.updateDecision,
        }
      : null;

  const [sheet, setSheet] = useState<"menu" | "agent" | null>(null);
  const agent = useAgentAccess(session);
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

  // Apagar os dados troca o painel inteiro pela tela inicial, então o aviso mora fora dele.
  const [deleted, setDeleted] = useState(false);
  if (deleted && session.authenticated) setDeleted(false);

  const panel = {
    chat,
    agent,
    onOpenAgent: () => setSheet("agent"),
    onDeleted: () => {
      const restarted = chat.startAfresh();
      setDeleted(true);
      return restarted;
    },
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
    <div className="flex h-[var(--visible-height,100dvh)] flex-col" onClickCapture={ignoreSecondClick}>
      <ChatHeader
        connection={connectionOf(state)}
        customerName={session.authenticated ? session.user_name : null}
        onEndService={session.authenticated ? chat.restart : null}
        hasTrace={hasTrace}
        onOpenMenu={() => setSheet("menu")}
      />

      <div
        // Escondida até o React chegar, se há uma conversa a retomar (ver public/theme.js).
        data-first-screen={atTheDoor || undefined}
        // Sem margem: no celular uma folha vai de uma borda da janela à outra. Quem recua é o texto (ver
        // `column` em globals.css).
        // min-h-0: com letra grande a barra do topo ocupa duas linhas, e o que sobra ainda é o limite daqui.
        className="flex min-h-0 flex-1 overflow-hidden"
      >
        <main
          className={cn(
            // relative: sem ele, os textos só para leitor de tela (absolutos) esticavam a página.
            "relative flex min-w-0 flex-1 flex-col overflow-hidden",
            // A tela inicial é uma página, e o campo vem no fim dela. Preso embaixo, ele deixava à vista um
            // roteiro só em um celular ou em um notebook baixo; com o celular deitado, nenhum.
            atTheDoor && "overflow-y-auto"
          )}
          aria-label={t("region")}
        >
          <h1 className="sr-only">{t("heading")}</h1>
          {deleted && <DeletedNotice />}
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
                  onCreateAccount={chat.startSignup}
                  onChooseCountry={chat.chooseCountry}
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
              // Na tela inicial os clientes e o cadastro já estão na lista, acima ou ao lado.
              demo={atTheDoor ? { ...demo, personas: [], signupEnabled: false } : demo}
              pending={pending}
              // Enquanto um roteiro entra, o foco espera pelo botão do primeiro passo.
              atTheDoor={atTheDoor || scenes.queued !== null}
              guide={
                progress && (
                  <SceneGuide
                    progress={progress}
                    trace={readableTrace(lastAnswer?.trace ?? null)}
                    hasDecision={lastDecision !== null}
                    onSend={scenes.sendStep}
                    onLeave={scenes.leave}
                    onAnother={chat.restart}
                  />
                )
              }
              savedDraft={chat.savedDraft}
              ended={state.ended}
              onDraft={chat.saveDraft}
              onSend={chat.send}
              onChip={chat.sendChip}
              onRestart={chat.restart}
              onSelectPersona={chat.loginAsPersona}
              onCreateAccount={chat.startSignup}
            />
          )}
        </main>

        {/* Com rolagem própria: em um notebook de 650 px de altura o painel não cabe inteiro. `relative`
            prende a ela os textos só para leitor de tela, que são absolutos: soltos, eles esticavam a
            página, que rolava até uma área vazia. */}
        {/* Cada largura é a do texto, mais o intervalo até a conversa sem os 32 px que já são dela. Na tela
            inicial a coluna é uma tabela de clientes, e precisa de mais. */}
        <div
          className={cn(
            "column relative hidden shrink-0 overflow-y-auto pb-6 [--column-right:var(--gutter)] md:block min-[1100px]:[--column-left:40px]",
            atTheDoor
              ? "w-[calc(344px+var(--gutter))] pt-2.5 [--column-left:24px] min-[1100px]:w-[calc(432px+var(--gutter))]"
              : "w-[calc(224px+var(--gutter))] pt-3 [--column-left:16px] min-[1100px]:w-[calc(280px+var(--gutter))]"
          )}
        >
          <SidePanel {...panel} />
        </div>
      </div>

      {sheet === "menu" && (
        <ChatMenu {...panel} hasTrace={hasTrace} onClose={() => setSheet(null)} />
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
