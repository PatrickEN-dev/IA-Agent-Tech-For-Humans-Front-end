"use client";

import { useRef, useState } from "react";
import { AlertCircle, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useFocusHandover } from "@/hooks/useFocusHandover";
import type { Failure } from "@/lib/conversation/failure";
import { useCountry } from "@/lib/country/CountryProvider";
import { scaleFor } from "@/lib/credit/amount";
import type { Decision, SimulationRequest } from "@/types/api";
import { exampleProfile, InterviewFields } from "./InterviewFields";
import { LimitBar } from "./LimitBar";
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
  const ref = useRef<HTMLDivElement>(null);
  useFocusHandover(ref);
  const { reason } = failure;
  // As frases gerais falam de mensagens, e aqui o cliente não mandou nenhuma.
  const text =
    reason === "not_understood" || reason === "unexpected"
      ? t(`failure.${reason}`)
      : failureText(failure);

  return (
    <div ref={ref} role="alert" className="space-y-3">
      <p className="flex items-start gap-2 font-semibold text-fail">
        <AlertCircle size={20} className="mt-[3px] shrink-0" aria-hidden="true" />
        {text}
      </p>
      {reason !== "not_understood" && reason !== "session_ended" && (
        <Button variant="secondary" onClick={onRetry}>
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
  const [amount, setAmount] = useState<number | null>(decision.requested);
  const [withInterview, setWithInterview] = useState(decision.kind === "interview");
  const country = useCountry();
  const [profile, setProfile] = useState(() => exampleProfile(country));
  // Fixa enquanto a folha está aberta: uma régua que muda de tamanho anda sozinha sob o dedo.
  const [scale] = useState(() =>
    scaleFor(decision.requested ?? 0, decision.ceiling * 2, limitToday)
  );

  const request: SimulationRequest = {
    ...(amount ? { requested_limit: amount } : {}),
    ...(withInterview ? { profile } : {}),
  };
  const { result, loading, failure, retry } = useSimulation(sessionId, request);

  return (
    <Dialog
      title={t("title")}
      subtitle={t("note")}
      onClose={onClose}
      className="max-h-[92dvh] md:m-auto md:max-h-[85dvh] md:w-[calc(100%-3rem)] md:max-w-[860px]"
      bodyClassName="[container-type:inline-size] md:grid md:grid-cols-2 md:grid-rows-[auto_auto_1fr] md:gap-x-12 md:px-8 md:pb-8"
    >
      <div className="px-5 pb-6 pt-2 md:row-span-3 md:p-0 md:pt-2.5">
        <MoneyField label={t("amount")} value={amount} scale={scale} onChange={setAmount} />
        <div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 font-semibold">
            <span className="relative grid h-5 w-5 shrink-0 place-items-center">
              <input
                type="checkbox"
                checked={withInterview}
                onChange={(event) => setWithInterview(event.target.checked)}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded border-[1.5px] border-control bg-field checked:border-action checked:bg-action"
              />
              {withInterview && (
                <Check
                  size={14}
                  strokeWidth={3}
                  className="pointer-events-none relative text-action-ink forced-colors:text-[CanvasText]"
                  aria-hidden="true"
                />
              )}
            </span>
            {t("with_interview")}
          </label>
          {withInterview && (
            <>
              <p className="mb-4 text-sm text-ink-2">{t("example")}</p>
              <InterviewFields profile={profile} onChange={setProfile} />
            </>
          )}
        </div>
      </div>

      {/*
        Presa ao pé da folha no celular, onde cabe: com a letra muito aumentada ela cobriria os campos. O fio
        separa o resultado dos campos que passam por trás dele.
      */}
      <div
        aria-live="polite"
        aria-busy={loading}
        className="bottom-0 z-10 border-ink bg-page px-5 pb-2.5 pt-3.5 max-md:border-t-2 max-md:[@container_(min-width:18rem)]:sticky md:px-0 md:pt-2.5"
      >
        {failure ? (
          <SimulationFailure failure={failure} onRetry={retry} />
        ) : result ? (
          <SimulationSummary simulation={result} loading={loading} />
        ) : (
          <p>{t("calculating")}</p>
        )}
      </div>

      {result && !failure && (
        <>
          <div className="px-5 md:px-0">
            <LimitBar
              limit={limitToday}
              score={result.score_after}
              ceiling={result.ceiling_after}
              reviewLimit={result.review_limit ?? null}
              requested={amount || null}
              requestedClassName="text-xl"
              country={result.country}
            />
          </div>
          <div className="px-5 py-6 md:px-0 md:pb-0">
            <SimulationDetails simulation={result} />
          </div>
        </>
      )}
    </Dialog>
  );
}
