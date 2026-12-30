"use client";

import { useId } from "react";
import { CircleCheck, CircleSlash, Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { Proposal } from "@/lib/credit/proposals";
import { formatMoney, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ActionDecision, ProposedAction } from "@/types/api";
import { useDeadline } from "./useDeadline";

interface ConfirmCardProps {
  proposal: Proposal;
  /** Outra resposta está a caminho: confirmar agora falaria de um momento que já passou. */
  disabled: boolean;
  onResolve: (decision: ActionDecision) => void;
}

const CLOSED_ICON = {
  confirmed: { icon: CircleCheck, tone: "text-success" },
  rejected: { icon: CircleSlash, tone: "text-ink-muted" },
  closed: { icon: CircleSlash, tone: "text-ink-muted" },
  expired: { icon: Clock, tone: "text-ink-muted" },
} as const;

function Change({ action }: { action: ProposedAction }) {
  const t = useTranslations("credit.confirm");
  const locale = useLocale();
  if (action.type === "profile_update") return <p className="mt-0.5">{t("profile_effect")}</p>;
  if (action.proposed === null) return null;

  const to = formatMoney(action.proposed, locale);
  return (
    <p className="mt-0.5 text-base font-semibold tabular-nums text-ink">
      {action.current === null
        ? to
        : t("change", { from: formatMoney(action.current, locale), to })}
    </p>
  );
}

/**
 * A pergunta antes de qualquer mudança: o que vai mudar, o que deve acontecer e os dois botões.
 *
 * Os botões resolvem a ação pelo id, e não por uma mensagem que o assistente teria que entender.
 * Depois de respondida ou vencida a proposta fica na conversa, sem botões e com o que houve.
 */
export function ConfirmCard({ proposal, disabled, onResolve }: ConfirmCardProps) {
  const t = useTranslations("credit.confirm");
  const tKind = useTranslations("credit.kind");
  const locale = useLocale();
  const titleId = useId();
  const { action, status } = proposal;
  const deadline = useDeadline(action.expires_at);

  // Depois de um clique sem resposta o prazo não encerra nada: só o servidor sabe se ele valeu.
  const waiting = status === "open" || status === "sending" || status === "unanswered";
  const ending = status === "open" && deadline === "passed" ? "expired" : waiting ? null : status;
  const locked = disabled || status === "sending";
  const { icon: Icon, tone } = CLOSED_ICON[ending ?? "closed"];

  const resolve = (decision: ActionDecision) => {
    if (!locked) onResolve(decision);
  };

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className={cn(
        "break-words rounded border bg-surface px-4 py-3 text-sm leading-relaxed text-ink",
        ending ? "border-line" : "border-navy-ink"
      )}
    >
      <p id={titleId} className="text-ink-muted">
        {action.type === "profile_update" ? t("profile_title") : tKind(action.type)}
        {action.origin === "external_agent" && (
          <span className="block font-medium text-ink">{t("external_agent")}</span>
        )}
      </p>
      <Change action={action} />
      {!ending && action.expected_outcome && <p>{t(`expected.${action.expected_outcome}`)}</p>}

      {!ending && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:flex">
            <Button className="h-11" aria-disabled={locked} onClick={() => resolve("confirm")}>
              {t("confirm")}
            </Button>
            <Button
              variant="secondary"
              className="h-11"
              aria-disabled={locked}
              onClick={() => resolve("reject")}
            >
              {t("reject")}
            </Button>
          </div>
          <p className="mt-2 text-xs text-ink-muted">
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
          <p className="mt-1 flex items-start gap-2 text-ink">
            <Icon size={16} className={cn("mt-[3px] shrink-0", tone)} aria-hidden="true" />
            {t(`ending.${ending}`)}
          </p>
        )}
      </div>
    </div>
  );
}
