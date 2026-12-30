"use client";

import { useMemo, type ReactNode } from "react";
import { AlertCircle, ArrowDown, Loader2, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { wasRefused, type Failure } from "@/lib/conversation/failure";
import type { ConversationState } from "@/lib/conversation/state";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AssistantMessage, ChatMessage as Message, UserMessage } from "@/types/chat";
import { Announcer } from "./Announcer";
import { ChatMessage } from "./ChatMessage";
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
    <div
      className="flex items-start gap-2 rounded border border-danger/40 bg-danger-tint px-3 py-2 text-sm leading-relaxed text-danger"
      role="alert"
    >
      <AlertCircle size={16} className="mt-[3px] shrink-0" aria-hidden="true" />
      <span>{children}</span>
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
    <div className="flex max-w-full flex-col items-end gap-1.5">
      <FailureNotice>
        <span className="font-medium">
          {t(wasRefused(message.failure) ? "not_sent" : "no_answer")}.
        </span>{" "}
        {failureText(message.failure)}
      </FailureNotice>
      {/* Uma sessão encerrada não aceita reenvio: a saída é o cartão de encerramento, abaixo. */}
      {message.failure.reason !== "session_ended" && (
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={onRetry}
          className="max-md:h-11"
        >
          <RefreshCw size={14} aria-hidden="true" />
          {t("try_again")}
        </Button>
      )}
    </div>
  );
}

function Connecting({ slow }: { slow: boolean }) {
  const t = useTranslations("conversation");
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <Loader2 size={20} className="animate-spin text-ink-muted" aria-hidden="true" />
      <p className="text-sm font-medium text-ink">{t("connecting")}</p>
      {slow && <p className="max-w-xs text-xs text-ink-muted">{t("waking_up")}</p>}
    </div>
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
  const locale = useLocale();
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
    <div className={cn("relative min-h-0 flex-1 bg-surface-muted", intro && "max-md:flex-[1_0_auto] short:flex-[1_0_auto]")}>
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
          "relative h-full overflow-y-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-ink",
          intro && "hidden"
        )}
      >
        {connecting ? (
          <Connecting slow={slow} />
        ) : (
          <div className="space-y-5 px-4 py-5 [container-type:inline-size] md:px-6">
            {groups.map((group) => {
              const [first] = group;
              const isUser = first.role === "user";
              const sender = isUser ? (customerName ?? t("you")) : t("assistant");

              return (
                <div key={first.id} className={cn("flex gap-3", isUser && "flex-row-reverse")}>
                  <div className="shrink-0 pt-5">
                    {isUser ? (
                      <Avatar variant="user" initial={customerName?.charAt(0) ?? t("you_initial")} />
                    ) : (
                      <Avatar variant="assistant" />
                    )}
                  </div>
                  <div
                    className={cn(
                      "flex min-w-0 max-w-[85%] flex-col gap-1.5 md:max-w-[75%]",
                      isUser && "items-end"
                    )}
                  >
                    <div className="flex items-baseline gap-2 text-xs text-ink-muted">
                      <span className="font-medium text-ink">{sender}</span>
                      {first.timestamp && (
                        <time dateTime={first.timestamp.toISOString()} className="tabular-nums">
                          {formatTime(first.timestamp, locale)}
                        </time>
                      )}
                    </div>
                    {group.map((message) => (
                      <div
                        key={message.id}
                        data-message-id={message.id}
                        data-group-start={message === first || undefined}
                        className={cn(
                          "flex min-w-0 max-w-full flex-col gap-2",
                          isUser && "items-end"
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
                  </div>
                </div>
              );
            })}

            {pending && <TypingIndicator slow={slow} />}

            {failure && (
              <FailureNotice>
                {phase === "failed" && `${tErrors("init")} `}
                {failureText(failure)}
              </FailureNotice>
            )}
            {phase === "failed" && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onRetryOpening}
                  className="max-md:h-11"
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  {t("try_again")}
                </Button>
                {onStartOver && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onStartOver}
                    className="max-md:h-11"
                  >
                    {tEnd("start_over")}
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {isAway && !intro && (
        <button
          type="button"
          onClick={() => {
            scrollToEnd();
            // O botão some ao chegar no fim, e levaria junto o foco de quem usa o teclado.
            listRef.current?.focus({ preventScroll: true });
          }}
          className="absolute bottom-3 right-4 inline-flex h-9 animate-fade-in items-center gap-1.5 rounded border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink shadow-sm transition-colors hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
        >
          <ArrowDown size={14} aria-hidden="true" />
          {t("go_to_last")}
        </button>
      )}
    </div>
  );
}
