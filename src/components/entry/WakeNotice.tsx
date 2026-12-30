"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { GITHUB } from "@/components/site/links";
import { ExternalLink, PageLink } from "@/components/site/ProjectLinks";
import { Button } from "@/components/ui/Button";
import { useFocusHandover } from "@/hooks/useFocusHandover";
import type { ConversationState } from "@/lib/conversation/state";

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
    <div
      ref={ref}
      role="alert"
      className="flex shrink-0 flex-col gap-3 border-t border-danger/40 bg-danger-tint px-4 py-3 text-sm max-md:sticky max-md:bottom-0 short:sticky short:bottom-0 sm:flex-row sm:items-center sm:justify-between md:px-6"
    >
      <div className="leading-relaxed">
        <p className="font-medium text-danger">
          {cannotOpen && `${tErrors("init")} `}
          {failure ? failureText(failure) : t("explore.missing")}
        </p>
        {cannotOpen && (
          <p className="mt-0.5 text-ink">
            {t.rich("wake.meanwhile", {
              how: (text) => <PageLink href="/how-it-works">{text}</PageLink>,
              code: (text) => <ExternalLink href={GITHUB.front}>{text}</ExternalLink>,
            })}
          </p>
        )}
      </div>
      {(cannotOpen || demoStatus === "failed") && (
        <Button variant="secondary" onClick={onRetry} className="shrink-0 max-md:h-11">
          <RefreshCw size={14} aria-hidden="true" />
          {tConversation("try_again")}
        </Button>
      )}
    </div>
  );
}

/**
 * O que está acontecendo com o servidor, no pé da tela inicial.
 *
 * Fica embaixo, e preso à borda no celular, para aparecer sem empurrar a lista de roteiros sob o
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
    <div className="shrink-0 border-t border-accent/50 bg-surface px-4 py-3 text-sm leading-relaxed text-ink max-md:sticky max-md:bottom-0 short:sticky short:bottom-0 md:px-6">
      {phase === "ready" ? (
        <p>{tConversation("still_waiting")}</p>
      ) : (
        <p>
          {t("wake.text")} {queued && t("wake.queued")}
        </p>
      )}
      <p className="text-ink-muted" aria-hidden="true">
        <Elapsed since={waitingSince} />
      </p>
    </div>
  );
}
