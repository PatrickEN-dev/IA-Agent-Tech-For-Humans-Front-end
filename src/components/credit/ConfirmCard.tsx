"use client";

import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bubble, Stamp } from "@/components/ui/Bubble";
import { Button } from "@/components/ui/Button";
import { useMoney } from "@/lib/country/CountryProvider";
import type { Proposal } from "@/lib/credit/proposals";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ActionDecision } from "@/types/api";
import { LimitDrawing } from "./LimitBar";
import { useDeadline } from "./useDeadline";

interface ConfirmCardProps {
  proposal: Proposal;
  /** Outra resposta está a caminho: confirmar agora falaria de um momento que já passou. */
  disabled: boolean;
  onResolve: (decision: ActionDecision) => void;
  time?: Date | null;
  first?: boolean;
  animate?: boolean;
}

/**
 * A pergunta antes de qualquer mudança: o que vai mudar, até quando ela vale e os dois botões.
 *
 * Os botões resolvem a ação pelo id, e não por uma mensagem que o assistente teria que entender.
 * Depois de respondida ou vencida ela já não espera ninguém: no lugar deles fica o registro do que houve.
 */
export function ConfirmCard({
  proposal,
  disabled,
  onResolve,
  time,
  first,
  animate,
}: ConfirmCardProps) {
  const t = useTranslations("credit.confirm");
  const locale = useLocale();
  const titleId = useId();
  const { action, status } = proposal;
  const { type, current, expected_outcome: expected } = action;
  const money = useMoney(action.country);
  const deadline = useDeadline(action.expires_at);

  // A atualização do perfil não tem valor.
  const proposed = type === "profile_update" ? null : action.proposed;

  // Depois de um clique sem resposta o prazo não encerra nada: só o servidor sabe se ele valeu.
  const waiting = status === "open" || status === "sending" || status === "unanswered";
  const ending = status === "open" && deadline === "passed" ? "expired" : waiting ? null : status;
  const locked = disabled || status === "sending";

  const resolve = (decision: ActionDecision) => {
    if (!locked) onResolve(decision);
  };

  const terms = [
    proposed === null ? t("profile_effect") : current !== null && t("today", { limit: money(current) }),
    t("nothing_yet"),
    deadline === "running" && t("valid_until", { time: formatTime(new Date(action.expires_at), locale) }),
  ];

  return (
    <Bubble
      card
      first={first}
      role="group"
      aria-labelledby={titleId}
      className={cn(animate && "animate-grow")}
    >
      <h2 id={titleId} className="font-semibold">
        {t(`title.${type}`)}
      </h2>
      {action.origin === "external_agent" && (
        <p className="text-md text-ink-2">{t("external_agent")}</p>
      )}
      {proposed !== null && (
        <>
          <p className="mt-0.5 text-[length:min(1.75rem,10cqw)] font-semibold leading-tight tabular-nums">{money(proposed)}</p>
          <LimitDrawing
            on="bubble"
            limit={current}
            ceiling={null}
            requested={proposed}
            animate={animate}
            className="mb-2.5 mt-4"
          />
        </>
      )}

      {!ending && (
        <>
          {status === "unanswered" ? (
            // Sem saber se o clique valeu, a frase deixa de ser uma nota.
            <p className="mt-1 text-md font-semibold">{t("unanswered")}</p>
          ) : (
            <p className="mt-1 text-md text-ink-2">{terms.filter(Boolean).join(" ")}</p>
          )}
          {/* Só o que foge do esperado: quem confirma um aumento conta com a aprovação. */}
          {(expected === "pending_review" || expected === "denied") && (
            <p className="mt-1 text-md">{t(`expected.${expected}`)}</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              className="min-h-10 px-4"
              aria-disabled={locked}
              onClick={() => resolve("confirm")}
            >
              {t("confirm")}
            </Button>
            <Button
              variant="secondary"
              className="min-h-10 px-4"
              aria-disabled={locked}
              onClick={() => resolve("reject")}
            >
              {t("reject")}
            </Button>
          </div>
        </>
      )}

      {/* Existe desde o começo, vazia: uma região criada já com texto costuma não ser lida. */}
      <div role="status">
        {ending && <p className="mt-1 text-md text-ink-2">{t(`ending.${ending}`)}</p>}
      </div>
      <Stamp time={time} ownLine />
    </Bubble>
  );
}
