"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { GITHUB } from "@/components/site/links";
import { ExternalLink, PageLink } from "@/components/site/ProjectLinks";
import { Button } from "@/components/ui/Button";
import { useFocusHandover } from "@/hooks/useFocusHandover";
import type { ConversationState } from "@/lib/conversation/state";
import { cn } from "@/lib/utils";

/**
 * O pé da tela inicial. Onde ela não cabe inteira o aviso fica preso à borda, e a linha de tinta o separa
 * dos roteiros que passam por baixo dele.
 */
function Foot({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-notice className="column sticky bottom-0">
      <div {...props} className={cn("hang border-t-2 border-ink bg-page pb-3.5 pt-3", className)} />
    </div>
  );
}

/** Segundos desde o começo da espera. Só conta o que passou: quanto falta ninguém sabe. */
function Elapsed({ since }: { since: number }) {
  const t = useTranslations("entry.wake");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.round((now - since) / 1000));
  return <span className="tabular-nums">{t("elapsed", { seconds })}</span>;
}

interface WakeNoticeProps {
  chat: ConversationState;
  /** Há um roteiro escolhido, à espera do servidor. */
  queued: boolean;
  onRetry: () => void;
}

/** O servidor não abriu a conversa, não mandou os clientes ou recusou a entrada. */
function FailureNotice({ chat, onRetry }: Pick<WakeNoticeProps, "chat" | "onRetry">) {
  const t = useTranslations("entry");
  const tErrors = useTranslations("errors");
  const tConversation = useTranslations("conversation");
  const failureText = useFailureText();
  const ref = useRef<HTMLDivElement>(null);
  useFocusHandover(ref);
  const { phase, demoStatus, failure } = chat;
  const cannotOpen = phase === "failed";

  return (
    <Foot
      ref={ref}
      role="alert"
      className="flex flex-col items-start gap-x-4 gap-y-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <p className="font-semibold text-fail">
          {cannotOpen && `${tErrors("init")} `}
          {failure ? failureText(failure) : t("explore.missing")}
        </p>
        {cannotOpen && (
          <p className="mt-0.5">
            {t.rich("wake.meanwhile", {
              how: (text) => <PageLink href="/how-it-works">{text}</PageLink>,
              code: (text) => <ExternalLink href={GITHUB.front}>{text}</ExternalLink>,
            })}
          </p>
        )}
      </div>
      {(cannotOpen || demoStatus === "failed") && (
        <Button variant="secondary" onClick={onRetry} className="shrink-0">
          {tConversation("try_again")}
        </Button>
      )}
    </Foot>
  );
}

/**
 * O que está acontecendo com o servidor.
 *
 * Fica no pé da tela inicial para aparecer sem empurrar a lista de roteiros sob o
 * dedo do visitante. Quem usa leitor de tela ouve a espera pelo Announcer da conversa; a falha é um
 * alerta.
 */
export function WakeNotice({ chat, queued, onRetry }: WakeNoticeProps) {
  const t = useTranslations("entry");
  const tConversation = useTranslations("conversation");
  const { phase, demoStatus, failure, slow, waitingSince } = chat;

  if (failure || (phase === "ready" && demoStatus === "failed")) {
    return <FailureNotice chat={chat} onRetry={onRetry} />;
  }

  if (!slow || waitingSince === null) return null;
  return (
    <Foot>
      {phase === "ready" ? (
        <p>{tConversation("still_waiting")}</p>
      ) : (
        <p>
          {t("wake.text")} {queued && t("wake.queued")}
        </p>
      )}
      <p className="text-sm text-ink-2" aria-hidden="true">
        <Elapsed since={waitingSince} />
      </p>
    </Foot>
  );
}
