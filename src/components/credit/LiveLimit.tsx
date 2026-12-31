"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { SessionView } from "@/lib/conversation/state";
import { useCountry, useMoney } from "@/lib/country/CountryProvider";
import { mustNotSend } from "@/lib/country/ssn";
import { wantedLimit } from "@/lib/credit/amount";
import { cn } from "@/lib/utils";
import { LimitDrawing } from "./LimitBar";
import { useSimulation } from "./useSimulation";

interface LiveLimitProps {
  /** O que está no campo, ainda não enviado. */
  text: string;
  session: SessionView;
  limitToday: number | null;
}

function LiveBar({
  sessionId,
  amount,
  limitToday,
}: {
  sessionId: string;
  amount: number | null;
  limitToday: number | null;
}) {
  const t = useTranslations("credit.live");
  const { answer, failure } = useSimulation(
    sessionId,
    amount === null ? null : { requested_limit: amount }
  );
  const money = useMoney(answer?.result.country);
  const outcome = answer?.result.outcome;
  const asked = answer?.request.requested_limit ?? 0;

  // Abre com a resposta do valor digitado. Aberta, segue com a anterior até a próxima chegar, para não piscar.
  const [open, setOpen] = useState(false);
  const shows = amount !== null && !failure && Boolean(outcome) && (open || asked === amount);
  if (shows !== open) setOpen(shows);

  return (
    <div className="relative">
      {/* Existe desde o começo, vazia: uma região criada já com texto costuma não ser lida. */}
      <p role="status" className="sr-only">
        {shows && outcome && `${money(asked)} ${t(outcome)}`}
      </p>
      <div
        aria-hidden="true"
        className={cn(
          "grid transition-[grid-template-rows] duration-[160ms] ease-out",
          shows ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        )}
      >
        {/* Fechando, ela ainda mostra a última resposta: vazia, sumiria de uma vez. */}
        <div className="min-h-0 overflow-hidden">
          {answer && outcome && (
            <>
              <p className="flex flex-wrap justify-between gap-x-3 px-1.5 pt-0.5 text-sm text-ink-2">
                <span className="font-semibold tabular-nums text-ink">{money(asked)}</span>
                {t(outcome)}
              </p>
              <LimitDrawing
                limit={limitToday}
                ceiling={answer.result.ceiling_now}
                requested={asked}
                denied={outcome === "denied"}
                className="mx-1.5 mb-3 mt-2.5"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * A regra do banco respondendo enquanto se digita um valor, antes de qualquer pedido.
 *
 * Só quando o assunto é o limite, e com um valor sem dúvida: em qualquer outra pergunta, um número é outra coisa.
 */
export function LiveLimit({ text, session, limitToday }: LiveLimitProps) {
  const country = useCountry();
  const { authenticated, session_id: sessionId, proposed_action: proposal, state } = session;
  if (!authenticated || sessionId === null) return null;

  const answering = state === "credit_increase_flow";
  const listens = proposal === null && (answering || state === "authenticated");
  const amount =
    listens && !mustNotSend(text, country) ? wantedLimit(text, country, answering) : null;

  // Uma resposta do banco pode mudar o limite ou o score, e o que se sabia antes dela já não vale.
  const key = `${sessionId} ${session.revision}`;
  return <LiveBar key={key} sessionId={sessionId} amount={amount} limitToday={limitToday} />;
}
