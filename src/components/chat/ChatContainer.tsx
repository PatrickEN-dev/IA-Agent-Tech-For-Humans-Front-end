"use client";

import { useLayoutEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AgentAccessSheet } from "@/components/account/AgentAccessSheet";
import { DeletedNotice } from "@/components/account/DeletedNotice";
import { Opening } from "@/components/entry/Opening";
import { PersonaSheet } from "@/components/entry/PersonaSheet";
import { useScreenLines } from "@/components/entry/useScreenLines";
import { ProjectCredits } from "@/components/site/ProjectLinks";
import { Button, buttonVariants } from "@/components/ui/Button";
import { useAgentAccess } from "@/hooks/useAgentAccess";
import { useChat } from "@/hooks/useChat";
import { useLiveConversation } from "@/hooks/useLiveConversation";
import { useScenes } from "@/hooks/useScenes";
import { useVisibleHeight } from "@/hooks/useVisibleHeight";
import { Link } from "@/i18n/navigation";
import { openCaseOf } from "@/lib/conversation/merge";
import {
  connectionOf,
  hasTrace as anyTrace,
  isAtTheDoor,
  lastDecisionOf,
} from "@/lib/conversation/selectors";
import type { SessionView } from "@/lib/conversation/state";
import { proposalFor } from "@/lib/credit/proposals";
import { ignoreSecondClick } from "@/lib/doubleClick";
import { keepMoneyTogether } from "@/lib/format";
import type { SceneId } from "@/lib/scenarios";
import { applyTheme } from "@/lib/theme";
import { AboutSheet } from "./AboutSheet";
import { AnswerCards } from "./AnswerCards";
import { ChatFooter } from "./ChatFooter";
import { ChatHeader } from "./ChatHeader";
import { ChatMenu } from "./ChatMenu";
import { ChatMessages } from "./ChatMessages";
import { DataSheet } from "./DataSheet";

/** O que o campo mostra enquanto a primeira sessão não abre: a pergunta que ela sempre faz. */
const OPENING = { state: "collecting_cpf", expects: "cpf" } as const;

type OpenSheet = "menu" | "pick" | "data" | "about" | "agent";

export function ChatContainer() {
  const t = useTranslations("conversation");
  const tSay = useTranslations("entry.say");
  const locale = useLocale();
  const chat = useChat();
  useVisibleHeight();
  // Trocar de idioma remonta o <html>, e o tema escolhido saía com ele.
  useLayoutEffect(applyTheme, []);
  const { state } = chat;
  const { session, demo, messages, pending, phase } = state;
  const atTheDoor = isAtTheDoor(state);
  const lastDecision = lastDecisionOf(messages);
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
  const customerName = session.authenticated ? session.user_name : null;
  // Uma conta criada aqui pode ter o mesmo primeiro nome de um cliente da lista.
  const persona =
    session.account === "signup"
      ? undefined
      : demo.personas.find(({ primeiro_nome }) => primeiro_nome === customerName);
  const limitToday = lastDecision?.limit_after ?? persona?.limite_atual ?? null;

  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const close = () => setSheet(null);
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

  // Apagar os dados troca a conversa inteira pela primeira tela, então o aviso mora fora dela.
  const [deleted, setDeleted] = useState(false);
  if (deleted && session.authenticated) setDeleted(false);

  const scenes = useScenes(state);
  const { progress } = scenes;
  const lines = useScreenLines(state, progress, persona?.limite_atual ?? null);
  // Quem chega por um link de roteiro disse a mesma coisa que quem tocou na sugestão.
  if (atTheDoor && !lines.first && scenes.queued) lines.say(tSay(scenes.queued));
  const said = lines.first?.text ?? state.queuedText;
  const isEntering = atTheDoor && said !== null && state.failure === null && phase !== "failed";

  const retry = () => (phase === "failed" ? chat.retryOpening() : chat.retryDemo());
  const startScene = (id: SceneId) => {
    lines.say(tSay(id));
    scenes.choose(id);
    // Escolher depois de uma falha é também pedir uma nova tentativa.
    if (phase === "failed" || state.demoStatus === "failed") retry();
  };
  const restart = () => {
    lines.forget();
    return chat.restart();
  };

  const step = progress?.step?.kind === "message" ? progress.step : null;
  const isAsked = session.expects === "yes_no" || session.pending_offer !== null;
  const canTalk = session.state === "authenticated" && !session.proposed_action;
  const isOver = progress !== null && progress.step === null;
  const nextStep = step && canTalk && (
    <Button
      variant="reply"
      data-next-step
      aria-disabled={progress?.blocked}
      onClick={() => {
        if (!progress?.blocked) scenes.sendStep();
      }}
      className="aria-disabled:delay-500"
    >
      {keepMoneyTogether(step.text[locale])}
    </Button>
  );
  // Quem escreveu antes de escolher ouve a pergunta do documento, e quase ninguém tem um de teste.
  const isUnknown =
    !atTheDoor && demo.personas.length > 0 && ["welcome", "collecting_cpf"].includes(session.state);

  const footerSession: SessionView = { ...session, ...(phase !== "ready" && OPENING) };

  return (
    <div
      className="flex h-[var(--visible-height,100dvh)] flex-col items-center bg-page md:gap-3 md:bg-stage md:px-3.5 md:pb-3.5 md:pt-5 md:short:p-0"
      onClickCapture={ignoreSecondClick}
    >
      <div
        data-chat-window
        className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-page md:max-w-[47.5rem] md:rounded-window md:shadow-window md:short:rounded-none"
      >
        <ChatHeader
          connection={connectionOf(state)}
          customerName={customerName}
          agentActive={agent.active}
          typing={pending && phase === "ready"}
          onOpenMenu={() => setSheet("menu")}
        />

        <main
          // Escondida até o React chegar, se há uma conversa a retomar (ver public/theme.js).
          data-first-screen={atTheDoor || undefined}
          // relative: sem ele, os textos só para leitor de tela (absolutos) esticavam a página.
          className="relative flex min-h-0 min-w-0 flex-1 flex-col"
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
            atTheDoor={atTheDoor}
            isEntering={isEntering}
            notes={lines.notes}
            opening={
              (atTheDoor || lines.first) && (
                <Opening
                  chat={state}
                  atTheDoor={atTheDoor}
                  said={said}
                  saidAt={lines.first && new Date(lines.first.at)}
                  saidIn={lines.first?.locale}
                  onScene={startScene}
                  onPick={() => setSheet("pick")}
                  onRetry={retry}
                />
              )
            }
            onRetryOpening={chat.retryOpening}
            onStartOver={session.session_id ? restart : null}
            onRetryMessage={chat.retryMessage}
            renderAnswer={(message, place) => (
              <AnswerCards
                {...place}
                message={message}
                isLatest={message === messages.at(-1)}
                disabled={pending}
                onChip={chat.sendChip}
                credit={{
                  proposal: proposalFor(message, state),
                  onResolve: chat.resolveAction,
                  customer,
                }}
                // Depois da despedida a mesa está vazia, e nenhuma resposta chega.
                openCase={hasDesk && customer ? openCase : null}
              />
            )}
          />
          {(phase === "ready" || (atTheDoor && phase === "connecting")) && (
            <ChatFooter
              session={footerSession}
              demo={demo}
              // Com o servidor dormindo dá para escrever: o texto espera e sai sozinho (ver ConversationStore).
              pending={pending && phase === "ready"}
              atTheDoor={atTheDoor}
              isEntering={isEntering || scenes.queued !== null}
              // Uma pergunta do banco não esconde o roteiro: as respostas dela ficam ao lado da próxima fala.
              step={!isAsked && nextStep}
              after={
                isUnknown ? (
                  <Button variant="reply" onClick={() => setSheet("pick")}>
                    {tSay("pick")}
                  </Button>
                ) : isOver && canTalk && (!isAsked || progress.id === "trick") ? (
                  <>
                    {progress.id === "trick" && (
                      <Link href="/how-it-works#lab" className={buttonVariants({ variant: "reply" })}>
                        {tSay("lab")}
                      </Link>
                    )}
                    <Button variant="reply" onClick={restart}>
                      {tSay("another")}
                    </Button>
                  </>
                ) : (
                  isAsked && nextStep
                )
              }
              limitToday={limitToday}
              savedDraft={chat.savedDraft}
              ended={state.ended}
              onDraft={chat.saveDraft}
              // Quem tenta enganar escreve com as próprias palavras, e o roteiro segue daí.
              onSend={(text) => {
                // Antes de entrar, quem escreve deixou a sugestão de lado: o que vale é o que ele disse.
                if (atTheDoor) lines.forget();
                if (progress?.id === "trick" && nextStep) scenes.sendOwn(text);
                else void chat.send(text);
              }}
              onChip={chat.sendChip}
              onRestart={restart}
            />
          )}
        </main>
      </div>
      <footer className="hidden shrink-0 md:block md:short:hidden">
        <ProjectCredits />
      </footer>

      {sheet === "menu" && (
        <ChatMenu
          hasCustomer={customer !== null}
          hasData={customer !== null && session.account !== null}
          onOpen={setSheet}
          onEnd={() => {
            close();
            void restart();
          }}
          onClose={close}
        />
      )}
      {sheet === "pick" && (
        <PersonaSheet
          chat={state}
          current={customerName}
          onSelect={({ id, primeiro_nome }) => {
            close();
            scenes.leave();
            lines.say(tSay("persona", { name: primeiro_nome }));
            chat.loginAsPersona(id);
          }}
          onCreateAccount={() => {
            close();
            lines.forget();
            void chat.startSignup();
          }}
          onChooseCountry={chat.chooseCountry}
          onRetry={retry}
          onClose={close}
        />
      )}
      {sheet === "data" && (
        <DataSheet
          chat={chat}
          agent={agent}
          onDeleted={() => {
            lines.forget();
            const restarted = chat.startAfresh();
            setDeleted(true);
            return restarted;
          }}
          onClose={close}
        />
      )}
      {sheet === "about" && (
        <AboutSheet
          hasTrace={hasTrace}
          hasConversation={!atTheDoor}
          agent={agent}
          onOpenAgent={() => setSheet("agent")}
          onStartCost={() => {
            close();
            startScene("cost");
          }}
          onClose={close}
        />
      )}
      {sheet === "agent" && (
        <AgentAccessSheet
          agent={agent}
          proposal={session.proposed_action}
          onClose={() => {
            agent.forgetToken();
            close();
          }}
        />
      )}
    </div>
  );
}
