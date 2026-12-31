"use client";

import { useId, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ClosedIcon, DeniedIcon, DoneIcon } from "@/components/ui/OutcomeIcons";
import { useMoney } from "@/lib/country/CountryProvider";
import type { Proposal } from "@/lib/credit/proposals";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ActionDecision } from "@/types/api";
import { useDeadline } from "./useDeadline";

interface ConfirmCardProps {
  proposal: Proposal;
  /** Outra resposta está a caminho: confirmar agora falaria de um momento que já passou. */
  disabled: boolean;
  onResolve: (decision: ActionDecision) => void;
}

/**
 * A pergunta antes de qualquer mudança: o que vai mudar, o que deve acontecer e os dois botões.
 *
 * Os botões resolvem a ação pelo id, e não por uma mensagem que o assistente teria que entender.
 * Depois de respondida ou vencida ela já não espera ninguém: a folha sai, e ficam duas linhas com o registro do
 * que houve.
 */
export function ConfirmCard({ proposal, disabled, onResolve }: ConfirmCardProps) {
  const t = useTranslations("credit.confirm");
  const tKind = useTranslations("credit.kind");
  const tSimulator = useTranslations("credit.simulator");
  const locale = useLocale();
  const titleId = useId();
  const { action, status } = proposal;
  const money = useMoney(action.country);
  const deadline = useDeadline(action.expires_at);

  // A atualização do perfil não tem valor.
  const to = action.type === "profile_update" || action.proposed === null ? null : money(action.proposed);
  const from = action.current === null ? null : money(action.current);
  const kind =
    to === null
      ? t("profile_title")
      : tKind(action.type === "limit_decrease" ? "limit_decrease" : "limit_increase");

  // Depois de um clique sem resposta o prazo não encerra nada: só o servidor sabe se ele valeu.
  const waiting = status === "open" || status === "sending" || status === "unanswered";
  const ending = status === "open" && deadline === "passed" ? "expired" : waiting ? null : status;
  const locked = disabled || status === "sending";
  const EndingIcon =
    ending === "confirmed" ? DoneIcon : ending === "rejected" ? DeniedIcon : ClosedIcon;

  const resolve = (decision: ActionDecision) => {
    if (!locked) onResolve(decision);
  };

  // O valor pedido é azul: é o que o cliente escreveu.
  const asked = (chunks: ReactNode) => <span className="text-pen">{chunks}</span>;
  const title = "text-[1.5rem] font-bold leading-[1.2] tracking-[-0.018em] md:text-4xl md:leading-[1.2]";
  const expected =
    to === null
      ? t("profile_effect")
      : action.expected_outcome && t(`expected.${action.expected_outcome}`);

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className={cn("min-w-0 break-words", !ending && "paper hang pb-6 pt-[22px] md:pt-[26px]")}
    >
      {ending ? (
        <h2 className="text-sm tabular-nums text-ink-2">
          <span id={titleId}>{kind}</span>
          {to !== null && `, ${from === null ? to : tSimulator("change", { from, to })}`}
        </h2>
      ) : to === null ? (
        <h2 id={titleId} className={title}>
          {kind}
        </h2>
      ) : (
        <>
          <p id={titleId} className="text-sm text-ink-2">
            {kind}
          </p>
          <h2 className={cn(title, "tabular-nums")}>
            {from === null ? asked(to) : t.rich("change", { from, to, asked })}
          </h2>
        </>
      )}
      {action.origin === "external_agent" && (
        <p className={cn(ending ? "text-sm text-ink-2" : "mt-1 font-semibold")}>{t("external_agent")}</p>
      )}

      {!ending && (
        <>
          {expected && <p className="mt-1.5 max-w-[36em] text-pretty">{expected}</p>}
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button
              className="grow sm:grow-0"
              aria-disabled={locked}
              onClick={() => resolve("confirm")}
            >
              {t("confirm")}
            </Button>
            <Button
              variant="secondary"
              className="grow sm:grow-0"
              aria-disabled={locked}
              onClick={() => resolve("reject")}
            >
              {t("reject")}
            </Button>
          </div>
          <p
            className={cn(
              "mt-3 max-w-[36em] text-pretty",
              // Sem saber se o clique valeu, a frase deixa de ser uma nota.
              status === "unanswered" ? "font-semibold" : "text-sm text-ink-2"
            )}
          >
            {status === "unanswered"
              ? t("unanswered")
              : deadline === "running"
                ? t("valid_until", { time: formatTime(new Date(action.expires_at), locale) })
                : t("nothing_yet")}
          </p>
        </>
      )}

      {/* Existe desde o começo, vazia: uma região criada já com texto costuma não ser lida. */}
      <div role="status">
        {ending && (
          <p className="mt-0.5 flex items-start gap-2 font-semibold">
            <EndingIcon className="mt-0.5" />
            {t(`ending.${ending}`)}
          </p>
        )}
      </div>
    </div>
  );
}
