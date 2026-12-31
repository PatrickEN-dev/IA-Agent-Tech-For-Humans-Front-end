"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PanelAction } from "@/components/account/PanelAction";
import { ProjectSection } from "@/components/site/ProjectLinks";
import { isFlowOpen, type ConnectionStatus } from "@/lib/conversation/selectors";
import type { DemoOptions, SessionView } from "@/lib/conversation/state";
import { cn } from "@/lib/utils";
import { SERVICES, type ChipKey } from "./chips";
import { ConnectionBadge } from "./ConnectionBadge";
import { useStageLabel } from "./FlowProgress";
import { PersonaPicker } from "./PersonaPicker";
import { SafetyNote } from "./SafetyNote";

interface SessionPanelProps {
  connection: ConnectionStatus;
  session: SessionView;
  demo: DemoOptions;
  /** Protocolo da última decisão de crédito, se houve alguma. */
  lastProtocol: string | null;
  pending: boolean;
  onChip: (chip: ChipKey) => void;
  onSelectPersona: (personaId: string) => void;
  onCreateAccount: () => void;
  /** Dentro da janela do celular, que já tem o título. */
  embedded?: boolean;
  /** Seções da conta, entre os serviços e o projeto. */
  children?: ReactNode;
}

function Row({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    // Com a letra em 200% os dois lados não cabem em uma linha, e o protocolo se partia letra por letra: o
    // valor desce inteiro para a linha de baixo.
    <div
      className={cn("flex flex-wrap items-baseline justify-between gap-x-3 text-sm", className)}
    >
      <dt className="text-ink-2">{label}</dt>
      {/* Um nome sem espaços quebra dentro da coluna, em vez de alargar o painel. */}
      <dd className="ml-auto min-w-0 text-balance text-right font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** Painel lateral com o resumo do atendimento, como nos portais de internet banking. */
export function SessionPanel({
  connection,
  session,
  demo,
  lastProtocol,
  pending,
  onChip,
  onSelectPersona,
  onCreateAccount,
  embedded,
  children,
}: SessionPanelProps) {
  const t = useTranslations("panel");
  const tChips = useTranslations("chips");
  const stage = useStageLabel(session.state);

  const ended = session.state === "goodbye";
  const flowOpen = isFlowOpen(session);
  // Um serviço clicado no meio da entrevista jogava fora as respostas já dadas, sem avisar.
  const servicesEnabled = session.authenticated && !ended && !flowOpen && !pending;
  // No encerramento, a saída está no cartão principal, e leva à tela com a mesma lista.
  const showPersonas =
    !session.authenticated && !ended && (demo.personas.length > 0 || demo.signupEnabled);

  return (
    <aside className="space-y-7" aria-label={t("region")}>
      <section>
        {!embedded && <h2 className="font-bold">{t("title")}</h2>}
        <dl className="mt-1 space-y-1">
          {/* Em tela larga a barra do topo já diz os dois. */}
          {embedded && (
            <Row label={t("status")}>
              <ConnectionBadge connection={connection} />
            </Row>
          )}
          <Row label={t("customer")} className={cn(!embedded && "min-[900px]:hidden min-[900px]:short:flex")}>
            {session.authenticated && session.user_name ? session.user_name : t("not_identified")}
          </Row>
          <Row label={t("stage")}>{stage}</Row>
          {lastProtocol && (
            <Row label={t("last_protocol")}>
              <span className="tabular-nums">{lastProtocol}</span>
            </Row>
          )}
        </dl>
      </section>

      {showPersonas && (
        <PersonaPicker
          personas={demo.personas}
          signupEnabled={demo.signupEnabled}
          disabled={pending}
          onSelect={onSelectPersona}
          onCreateAccount={onCreateAccount}
        />
      )}

      <section>
        <h2 className="font-bold">{t("services")}</h2>
        {!ended && (!session.authenticated || flowOpen) && (
          <p className="mt-0.5 text-sm text-ink-2">
            {t(session.authenticated ? "services_during_flow" : "services_after_sign_in")}
          </p>
        )}
        <ul className="mt-1">
          {SERVICES.map((service) => (
            <li key={service}>
              <PanelAction
                disabled={!servicesEnabled || !session.available_actions.includes(service)}
                onClick={() => onChip(service)}
              >
                {tChips(`${service}.label`)}
              </PanelAction>
            </li>
          ))}
        </ul>
      </section>

      {children}

      {/* A mesma ordem da tela inicial (ver EntryPanel). */}
      <ProjectSection embedded={embedded} />
      <SafetyNote />
    </aside>
  );
}
