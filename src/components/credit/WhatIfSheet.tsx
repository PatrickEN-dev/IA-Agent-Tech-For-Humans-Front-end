"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { scaleFor } from "@/lib/credit/amount";
import type { Failure } from "@/lib/conversation/failure";
import type { Decision, SimulationRequest } from "@/types/api";
import { EXAMPLE_PROFILE, InterviewFields } from "./InterviewFields";
import { MoneyField } from "./MoneyField";
import { SimulationDetails, SimulationSummary } from "./SimulationResult";
import { useSimulation } from "./useSimulation";

interface WhatIfSheetProps {
  /** De onde a simulação parte. */
  decision: Decision;
  sessionId: string;
  limitToday: number;
  onClose: () => void;
}

function SimulationFailure({ failure, onRetry }: { failure: Failure; onRetry: () => void }) {
  const t = useTranslations("credit.simulator");
  const tConversation = useTranslations("conversation");
  const failureText = useFailureText();
  const { reason } = failure;
  // As frases gerais falam de mensagens, e aqui o cliente não mandou nenhuma.
  const text =
    reason === "rate_limited" || reason === "not_understood" || reason === "unexpected"
      ? t(`failure.${reason}`)
      : failureText(failure);

  return (
    <div role="alert" className="space-y-2">
      <p className="flex items-start gap-2 text-danger">
        <AlertCircle size={16} className="mt-[3px] shrink-0" aria-hidden="true" />
        {text}
      </p>
      {reason !== "not_understood" && reason !== "session_ended" && (
        <Button variant="secondary" className="h-11" onClick={onRetry}>
          {tConversation("try_again")}
        </Button>
      )}
    </div>
  );
}

/**
 * "E se?": o cliente mexe no valor e nas respostas, e a política responde na hora.
 *
 * Nenhuma conta é feita aqui. Uma cópia da fórmula no navegador um dia discordaria da decisão de
 * verdade, e o simulador passaria a prometer o que o banco não cumpre.
 */
export function WhatIfSheet({ decision, sessionId, limitToday, onClose }: WhatIfSheetProps) {
  const t = useTranslations("credit.simulator");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();
  const noteId = useId();
  const [amount, setAmount] = useState<number | null>(decision.requested);
  const [withInterview, setWithInterview] = useState(decision.kind === "interview");
  const [profile, setProfile] = useState(EXAMPLE_PROFILE);
  // Fixa enquanto a folha está aberta: uma régua que muda de tamanho anda sozinha sob o dedo.
  const [scale] = useState(() =>
    scaleFor(decision.requested ?? 0, decision.ceiling * 2, limitToday)
  );

  const request: SimulationRequest = {
    ...(amount ? { requested_limit: amount } : {}),
    ...(withInterview ? { profile } : {}),
  };
  const { result, loading, failure, retry } = useSimulation(sessionId, request);

  useEffect(() => {
    // `showModal` prende o foco, fecha com Esc e devolve o foco ao botão que abriu.
    dialogRef.current?.showModal();
  }, []);

  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={noteId}
      onClose={onClose}
      // Fora do conteúdo, o alvo é o próprio <dialog>. Só vale se o toque também começou lá: soltar
      // a régua além da borda da folha gera um clique igual, e não é um pedido para fechar.
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === event.currentTarget) close();
      }}
      className="mx-0 mb-0 mt-auto max-h-[92dvh] w-full max-w-none flex-col rounded-t-lg border border-line-strong bg-surface text-sm leading-relaxed text-ink backdrop:bg-black/50 open:flex md:m-auto md:max-h-[85dvh] md:w-[calc(100%-3rem)] md:max-w-3xl md:rounded-lg"
    >
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line py-2 pl-4 pr-2">
        <div className="py-1">
          <h2 id={titleId} className="text-base font-semibold">
            {t("title")}
          </h2>
          <p id={noteId} className="text-ink-muted">
            {t("note")}
          </p>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={t("close")}
          className="grid h-11 w-11 shrink-0 place-items-center rounded text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-2 md:grid-rows-[auto_1fr]">
        <div className="space-y-4 px-4 py-4 md:row-span-2 md:border-r md:border-line">
          <MoneyField label={t("amount")} value={amount} scale={scale} onChange={setAmount} />
          <div className="border-t border-line pt-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
              <span className="relative grid h-5 w-5 shrink-0 place-items-center">
                <input
                  type="checkbox"
                  checked={withInterview}
                  onChange={(event) => setWithInterview(event.target.checked)}
                  className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-[4px] border border-line-control bg-surface checked:border-navy-ink checked:bg-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                />
                {withInterview && (
                  <Check size={14} className="pointer-events-none relative text-white" aria-hidden="true" />
                )}
              </span>
              {t("with_interview")}
            </label>
            {withInterview && (
              <>
                <p className="mb-3 text-ink-muted">{t("example")}</p>
                <InterviewFields profile={profile} onChange={setProfile} />
              </>
            )}
          </div>
        </div>

        <div
          aria-live="polite"
          aria-busy={loading}
          className="sticky bottom-0 z-10 border-y border-line bg-surface-muted px-4 py-3 md:static md:border-t-0"
        >
          {failure ? (
            <SimulationFailure failure={failure} onRetry={retry} />
          ) : result ? (
            <SimulationSummary simulation={result} loading={loading} />
          ) : (
            <p className="text-ink-muted">{t("calculating")}</p>
          )}
        </div>

        <div className="px-4 py-4">
          {result && !failure && (
            <SimulationDetails
              simulation={result}
              limit={limitToday}
              requested={amount || null}
            />
          )}
        </div>
      </div>
    </dialog>
  );
}
