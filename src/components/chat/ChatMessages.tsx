"use client";

import { Fragment, useMemo, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PlacedNote } from "@/components/entry/useScreenLines";
import { Bubble, Stamp } from "@/components/ui/Bubble";
import { Button } from "@/components/ui/Button";
import { wasRefused, type Failure } from "@/lib/conversation/failure";
import type { ConversationState } from "@/lib/conversation/state";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AssistantMessage, ChatMessage as Message, UserMessage } from "@/types/chat";
import { Announcer } from "./Announcer";
import { TypingIndicator } from "./TypingIndicator";
import { useFailureText } from "./useFailureText";
import { useFollowConversation } from "./useFollowConversation";

const GROUP_WINDOW_MS = 3 * 60_000;

/** O que muda no desenho de uma resposta conforme o lugar dela na conversa. */
export interface AnswerPlace {
  /** Abre uma sequência do banco. */
  first: boolean;
  /** Acabou de chegar. */
  animate: boolean;
  /** Um roteiro fala logo depois dela. */
  noted: boolean;
}

interface ChatMessagesProps {
  messages: Message[];
  phase: ConversationState["phase"];
  pending: boolean;
  slow: boolean;
  failure: Failure | null;
  customerName: string | null;
  /** O começo da conversa, antes da primeira mensagem do servidor. */
  opening: ReactNode;
  /** Ninguém entrou nem escreveu ainda: o que o servidor já mandou espera a vez. */
  atTheDoor: boolean;
  /** O cliente já escolheu por onde começar, e a resposta está a caminho. */
  isEntering: boolean;
  notes: PlacedNote[];
  onRetryOpening: () => void;
  /** Ausente quando não há conversa guardada: aí tentar de novo já abre uma nova. */
  onStartOver: (() => void) | null;
  onRetryMessage: (messageId: string) => void;
  /** Os balões de cada resposta (ver AnswerCards). */
  renderAnswer: (message: AssistantMessage, place: AnswerPlace) => ReactNode;
}

/** Mensagens seguidas do mesmo autor, em poucos minutos, ficam juntas. */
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

function CustomerMessage({
  message,
  first,
  disabled,
  onRetry,
}: {
  message: UserMessage;
  first: boolean;
  disabled: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("conversation");
  const failureText = useFailureText();
  const { failure, status } = message;

  return (
    <>
      <Bubble
        from="customer"
        lang={message.locale}
        className={cn(!first && "rounded-tr-tail", status === "sending" && "animate-rise")}
      >
        <p className="whitespace-pre-wrap">
          {keepMoneyTogether(message.content)}
          <Stamp time={message.timestamp} status={status} />
        </p>
      </Bubble>
      {failure && (
        <div className="mt-1 flex max-w-[min(30rem,90cqw)] flex-col items-end gap-1.5 self-end text-right">
          <p role="alert" className="text-sm font-semibold text-fail">
            {t(wasRefused(failure) ? "not_sent" : "no_answer")}. {failureText(failure)}
          </p>
          {/* Uma sessão encerrada não aceita reenvio: a saída é o botão de começar de novo, embaixo. */}
          {failure.reason !== "session_ended" && (
            <Button variant="secondary" disabled={disabled} onClick={onRetry}>
              {t("try_again")}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function Connecting({ slow }: { slow: boolean }) {
  const t = useTranslations("conversation");
  return slow ? (
    <Bubble first className="animate-rise">
      <p>{t("waking_up")}</p>
    </Bubble>
  ) : (
    <p className="self-center text-note text-ink-2">{t("connecting")}</p>
  );
}

export function ChatMessages({
  messages,
  phase,
  pending,
  slow,
  failure,
  customerName,
  opening,
  atTheDoor,
  isEntering,
  notes,
  onRetryOpening,
  onStartOver,
  onRetryMessage,
  renderAnswer,
}: ChatMessagesProps) {
  const t = useTranslations("conversation");
  const tErrors = useTranslations("errors");
  const tEnd = useTranslations("end");
  const failureText = useFailureText();
  const shown = useMemo(() => (atTheDoor ? [] : messages), [atTheDoor, messages]);
  const groups = useMemo(() => groupMessages(shown), [shown]);
  const { listRef, handleScroll, scrollToEnd, isAway } = useFollowConversation({
    messages: shown,
    pending: pending && (!atTheDoor || isEntering),
    slow,
    isEntering,
  });

  const connecting = phase === "connecting" && messages.length === 0;
  const lastSaid = shown.findLastIndex((message) => message.role === "user");
  const newAnswers = shown.slice(lastSaid + 1).filter((message) => message.role === "assistant");
  const isNew = (message: Message) =>
    !message.restored && newAnswers.some((answer) => answer.id === message.id);

  return (
    <div className="relative min-h-0 flex-1">
      <Announcer answers={newAnswers} notes={notes} connecting={connecting} slow={slow && (!atTheDoor || isEntering)} />

      {/* tabIndex: sem ele, quem usa só o teclado não consegue rolar o histórico. */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        role="log"
        aria-live="off"
        aria-label={t("log")}
        aria-busy={pending}
        tabIndex={0}
        // relative: os textos só para leitor de tela são absolutos. Presos fora daqui, eles davam à
        // área da conversa uma rolagem escondida, e focar um deles tirava a tela do lugar.
        className="relative h-full overflow-y-auto overscroll-contain focus-visible:outline-offset-[-3px]"
      >
        {/* Com pouca coisa dita, ela fica embaixo, perto do campo. */}
        <div className="flex min-h-full flex-col justify-end gap-3 px-4 pb-3 pt-5 [container-type:inline-size] max-md:[@media(max-height:44rem)]:pt-3">
          {opening}
          {connecting && !opening && <Connecting slow={slow} />}

          {groups.map((group) => {
            const isUser = group[0].role === "user";
            return (
              <div key={group[0].id} data-entry className="flex flex-col gap-[3px]">
                <p className="sr-only">{isUser ? (customerName ?? t("you")) : t("assistant")}</p>
                {group.map((message, index) => {
                  const first = index === 0;
                  const said = notes.filter(({ after }) => after === message.id);
                  return (
                    <Fragment key={message.id}>
                      <div
                        data-message-id={message.id}
                        data-group-start={first || undefined}
                        className="flex min-w-0 flex-col gap-[3px]"
                      >
                        {message.role === "assistant" ? (
                          renderAnswer(message, {
                            first,
                            animate: isNew(message),
                            noted: said.length > 0,
                          })
                        ) : (
                          <CustomerMessage
                            message={message}
                            first={first}
                            disabled={pending}
                            onRetry={() => onRetryMessage(message.id)}
                          />
                        )}
                      </div>
                      {said.map(({ key, text, locale }) => (
                        <Bubble key={key} lang={locale} className="animate-rise">
                          <p>{text}</p>
                        </Bubble>
                      ))}
                    </Fragment>
                  );
                })}
              </div>
            );
          })}

          {pending && (!atTheDoor || isEntering) && !connecting && <TypingIndicator slow={slow} />}

          {!atTheDoor && (failure || phase === "failed") && (
            <div role="alert" className="flex flex-col">
              <Bubble first>
                {failure && (
                  <p className="font-semibold text-fail">
                    {phase === "failed" && `${tErrors("init")} `}
                    {failureText(failure)}
                  </p>
                )}
                {phase === "failed" && (
                  <div className="mb-1 mt-2.5 flex flex-wrap gap-2">
                    <Button onClick={onRetryOpening} className="min-h-10">
                      {t("try_again")}
                    </Button>
                    {onStartOver && (
                      <Button variant="secondary" onClick={onStartOver} className="min-h-10">
                        {tEnd("start_over")}
                      </Button>
                    )}
                  </div>
                )}
              </Bubble>
            </div>
          )}
        </div>
      </div>

      {isAway && (
        <button
          type="button"
          aria-label={t("go_to_last")}
          onClick={() => {
            scrollToEnd();
            // O botão some ao chegar no fim, e levaria junto o foco de quem usa o teclado.
            listRef.current?.focus({ preventScroll: true });
          }}
          className="absolute bottom-2.5 right-4 grid h-11 w-11 animate-fade-in place-items-center rounded-full border border-line bg-page shadow-float"
        >
          <ChevronDown size={22} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
