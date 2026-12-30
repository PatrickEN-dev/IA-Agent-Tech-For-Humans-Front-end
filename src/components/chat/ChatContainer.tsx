"use client";

import { useTranslations } from "next-intl";
import { useChat } from "@/hooks/useChat";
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

  return (
    <div className="flex h-[100dvh] flex-col">
      <ChatHeader
        connection={connection}
        customerName={session.authenticated ? session.user_name : null}
        onEndService={session.authenticated ? chat.restart : null}
        hasTrace={hasTrace(messages)}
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
        </div>
      </div>
    </div>
  );
}
