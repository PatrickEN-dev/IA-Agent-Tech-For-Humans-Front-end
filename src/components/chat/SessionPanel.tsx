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
  /** Dentro da janela do celular, que já tem o título e a borda. */
  embedded?: boolean;
  /** Seções da conta, entre os serviços e o projeto. */
  children?: ReactNode;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    // Com a letra em 200% os dois lados não cabem em uma linha, e o protocolo se partia letra por letra: o
    // valor desce inteiro para a linha de baixo.
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      {/* Um nome sem espaços quebra dentro da coluna, em vez de alargar o painel. */}
      <dd className="ml-auto min-w-0 text-right font-medium text-ink [overflow-wrap:anywhere]">{children}</dd>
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
    <aside
      className={cn("flex flex-col bg-surface", !embedded && "rounded border border-line")}
      aria-label={t("region")}
    >
      <section className="border-b border-line px-4 py-3">
        {!embedded && <h2 className="text-sm font-semibold text-ink">{t("title")}</h2>}
        <dl className="mt-1 divide-y divide-line">
          <Row label={t("status")}>
            <ConnectionBadge connection={connection} />
          </Row>
          <Row label={t("customer")}>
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
        <div className="border-b border-line px-4 py-3">
          <PersonaPicker
            personas={demo.personas}
            signupEnabled={demo.signupEnabled}
            disabled={pending}
            onSelect={onSelectPersona}
            onCreateAccount={onCreateAccount}
          />
        </div>
      )}

      <section className="border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">{t("services")}</h2>
        {!ended && (!session.authenticated || flowOpen) && (
          <p className="mt-1 text-xs text-ink-muted">
            {t(session.authenticated ? "services_during_flow" : "services_after_sign_in")}
          </p>
        )}
        <ul className="-mx-2 mt-1">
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
      <div className="border-b border-line">
        <ProjectSection embedded={embedded} />
      </div>
      <SafetyNote embedded={embedded} />
    </aside>
  );
}
