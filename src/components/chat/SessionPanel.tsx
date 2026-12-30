"use client";

import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { isFlowOpen, type ConnectionStatus } from "@/lib/conversation/selectors";
import type { DemoOptions, SessionView } from "@/lib/conversation/store";
import { cn } from "@/lib/utils";
import { SERVICES, type ChipKey } from "./chips";
import { ConnectionBadge } from "./ConnectionBadge";
import { useStageLabel } from "./FlowProgress";
import { PersonaPicker } from "./PersonaPicker";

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
  /** Seções da conta, entre os serviços e o aviso de segurança. */
  children?: ReactNode;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-medium text-ink">{children}</dd>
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
  const tHow = useTranslations("how");
  const stage = useStageLabel(session.state);

  const ended = session.state === "goodbye";
  const flowOpen = isFlowOpen(session);
  // Um serviço clicado no meio da entrevista jogava fora as respostas já dadas, sem avisar.
  const servicesEnabled = session.authenticated && !ended && !flowOpen && !pending;
  // No encerramento, a mesma lista já está no cartão principal.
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
              <button
                type="button"
                disabled={!servicesEnabled || !session.available_actions.includes(service)}
                onClick={() => onChip(service)}
                className="w-full rounded px-2 py-1.5 text-left text-sm text-ink transition-colors hover:bg-navy-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink max-md:min-h-11 disabled:cursor-default disabled:text-ink-muted disabled:hover:bg-transparent"
              >
                {tChips(`${service}.label`)}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {children}

      <section className="px-4 py-3 text-xs leading-relaxed text-ink-muted">
        <h2 className="flex items-center gap-1.5 font-medium text-ink">
          <ShieldCheck size={13} aria-hidden="true" />
          {t("safety")}
        </h2>
        <p className="mt-1">{t("safety_text")}</p>
        <p className="-mb-2 mt-1">
          <Link
            href="/how-it-works"
            className="inline-flex min-h-11 items-center rounded text-sm font-medium text-navy-ink underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
          >
            {tHow("title")}
          </Link>
        </p>
      </section>
    </aside>
  );
}
