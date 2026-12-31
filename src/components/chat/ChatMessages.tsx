"use client";

import { useMemo, type ReactNode } from "react";
import { AlertCircle, ArrowDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { wasRefused, type Failure } from "@/lib/conversation/failure";
import type { ConversationState } from "@/lib/conversation/state";
import { cn } from "@/lib/utils";
import type { AssistantMessage, ChatMessage as Message, UserMessage } from "@/types/chat";
import { Announcer } from "./Announcer";
import { ChatMessage } from "./ChatMessage";
import { STATEMENT_INDENT, StatementEntry } from "./StatementEntry";
import { TypingIndicator } from "./TypingIndicator";
import { useFailureText } from "./useFailureText";
import { useFollowConversation } from "./useFollowConversation";

const GROUP_WINDOW_MS = 3 * 60_000;

interface ChatMessagesProps {
  messages: Message[];
  phase: ConversationState["phase"];
  pending: boolean;
  slow: boolean;
  failure: Failure | null;
  customerName: string | null;
  /** A tela inicial, no lugar de uma conversa que ainda não começou. */
  intro: ReactNode;
  onRetryOpening: () => void;
  /** Ausente quando não há conversa guardada: aí tentar de novo já abre uma nova. */
  onStartOver: (() => void) | null;
  onRetryMessage: (messageId: string) => void;
  /** O que vai abaixo do texto de cada resposta (ver AnswerCards). */
  renderCards: (message: AssistantMessage) => ReactNode;
}

/** Mensagens seguidas do mesmo autor, em poucos minutos, dividem o remetente e o horário. */
function groupMessages(messages: Message[]): Message[][] {
  const groups: Message[][] = [];

  for (const message of messages) {
    const previous = groups.at(-1)?.at(-1);
    const apart =
      previous?.timestamp && message.timestamp
        ? message.timestamp.getTime() - previous.timestamp.getTime() >= GROUP_WINDOW_MS
        : false;

    if (previous?.role === message.role && !apart) groups.at(-1)!.push(message);
    else groups.push([message]);
  }

  return groups;
}

function FailureNotice({ children }: { children: ReactNode }) {
  return (
    <div className="flex max-w-[35em] items-start gap-2 font-semibold text-fail" role="alert">
      <AlertCircle size={18} className="mt-[3px] shrink-0" aria-hidden="true" />
      <p className="min-w-0 [overflow-wrap:anywhere]">{children}</p>
    </div>
  );
}

function UnsentMessage({
  message,
  disabled,
  onRetry,
}: {
  message: UserMessage;
  disabled: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("conversation");
  const failureText = useFailureText();
  if (!message.failure) return null;

  return (
    <div className="mt-1.5 flex flex-col items-start gap-2">
      <FailureNotice>
        {t(wasRefused(message.failure) ? "not_sent" : "no_answer")}. {failureText(message.failure)}
      </FailureNotice>
      {/* Uma sessão encerrada não aceita reenvio: a saída é o cartão de encerramento, abaixo. */}
      {message.failure.reason !== "session_ended" && (
        <Button variant="secondary" disabled={disabled} onClick={onRetry}>
          {t("try_again")}
        </Button>
      )}
    </div>
  );
}

function Connecting({ slow }: { slow: boolean }) {
  const t = useTranslations("conversation");
  return (
    <StatementEntry from="bank">
      <p className="text-ink-2">{t("connecting")}</p>
      {slow && <p className="mt-2.5 max-w-[35em] text-pretty">{t("waking_up")}</p>}
    </StatementEntry>
  );
}

export function ChatMessages({
  messages,
  phase,
  pending,
  slow,
  failure,
  customerName,
  intro,
  onRetryOpening,
  onStartOver,
  onRetryMessage,
  renderCards,
}: ChatMessagesProps) {
  const t = useTranslations("conversation");
  const tErrors = useTranslations("errors");
  const tEnd = useTranslations("end");
  const failureText = useFailureText();
  const groups = useMemo(() => groupMessages(messages), [messages]);
  const { listRef, handleScroll, scrollToEnd, isAway } = useFollowConversation({
    messages,
    pending,
    slow,
  });

  const connecting = phase === "connecting" && messages.length === 0;
  const newAnswers = messages
    .slice(messages.findLastIndex((message) => message.role === "user") + 1)
    .filter((message) => message.role === "assistant");

  return (
    // A tela inicial tem a altura do que está nela, e quem rola é a página (ver ChatContainer). Esticada, ela
    // deixava em um monitor alto um vão entre os roteiros e o campo.
    <div className={cn("relative", intro ? "shrink-0" : "min-h-0 flex-1")}>
      <Announcer answers={intro ? [] : newAnswers} connecting={connecting} slow={slow} />
      {intro}

      {/* tabIndex: sem ele, quem usa só o teclado não consegue rolar o histórico. */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        role="log"
        aria-live="off"
        aria-label={t("log")}
        aria-busy={pending}
        tabIndex={0}
        className={cn(
          // relative: os textos só para leitor de tela são absolutos. Presos fora daqui, eles davam à
          // área da conversa uma rolagem escondida, e focar um deles tirava a tela do lugar.
          // O contorno do foco vai por dentro: por fora, a borda da janela o cortava.
          "relative h-full overflow-y-auto focus-visible:outline-offset-[-3px]",
          intro && "hidden"
        )}
      >
        {/* Um texto fica dentro da margem de `column`; uma folha (`hang`) sai dela até a borda. */}
        <div className="column space-y-6 pb-6 pt-1.5 [container-type:inline-size] md:space-y-7 md:pb-7 md:pt-3">
          {connecting && <Connecting slow={slow} />}

          {groups.map((group) => {
            const [first] = group;
            const isUser = first.role === "user";

            return (
              <StatementEntry
                key={first.id}
                from={isUser ? "customer" : "bank"}
                customerName={customerName}
                timestamp={first.timestamp}
              >
                {group.map((message) => (
                  <div
                    key={message.id}
                    data-message-id={message.id}
                    data-group-start={message === first || undefined}
                    className={cn(
                      "flex min-w-0 flex-col",
                      !isUser && "gap-[18px] md:gap-5",
                      message !== first && (isUser ? "mt-2.5" : "mt-5")
                    )}
                  >
                    <ChatMessage message={message} />
                    {message.role === "assistant" ? (
                      renderCards(message)
                    ) : (
                      <UnsentMessage
                        message={message}
                        disabled={pending}
                        onRetry={() => onRetryMessage(message.id)}
                      />
                    )}
                  </div>
                ))}
              </StatementEntry>
            );
          })}

          {pending && <TypingIndicator slow={slow} />}

          {(failure || phase === "failed") && (
            <div className={STATEMENT_INDENT}>
              {failure && (
                <FailureNotice>
                  {phase === "failed" && `${tErrors("init")} `}
                  {failureText(failure)}
                </FailureNotice>
              )}
              {phase === "failed" && (
                <div className="mt-3 flex flex-wrap gap-2.5">
                  <Button onClick={onRetryOpening}>{t("try_again")}</Button>
                  {onStartOver && (
                    <Button variant="secondary" onClick={onStartOver}>
                      {tEnd("start_over")}
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {isAway && !intro && (
        <Button
          variant="secondary"
          onClick={() => {
            scrollToEnd();
            // O botão some ao chegar no fim, e levaria junto o foco de quem usa o teclado.
            listRef.current?.focus({ preventScroll: true });
          }}
          className="absolute bottom-3 right-5 animate-fade-in bg-page md:right-8"
        >
          <ArrowDown size={18} aria-hidden="true" />
          {t("go_to_last")}
        </Button>
      )}
    </div>
  );
}
