"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import type { AgentAccessControl } from "@/hooks/useAgentAccess";
import { parseReais } from "@/lib/credit/amount";
import { formatDateTime, formatMoney, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AgentAccess, AgentCall, AgentScope, ProposedAction } from "@/types/api";
import { CopyField } from "./CopyField";

/** Só quando o servidor não sugere um valor para este cliente. */
const DEFAULT_MAX_AMOUNT = 5000;
const SCOPES: AgentScope[] = ["read", "propose"];
const OUTCOMES: AgentCall["outcome"][] = ["ok", "refused", "error"];

/** O bloco que os clientes de MCP leem, com o endereço e o token já no lugar. */
function clientConfig(url: string, token: string): string {
  const server = { type: "http", url, headers: { Authorization: `Bearer ${token}` } };
  return JSON.stringify({ mcpServers: { "banco-agil": server } }, null, 2);
}

function Powers({ scopes }: { scopes: AgentScope[] }) {
  const t = useTranslations("agent_access");
  return (
    <div className="divide-y divide-line rounded border border-line text-sm leading-relaxed">
      <div className="px-3 py-2.5">
        <h3 className="font-medium text-ink">{t("can")}</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-ink marker:text-ink-muted">
          {scopes.map((scope) => (
            <li key={scope}>{t(`scope.${scope}`)}</li>
          ))}
        </ul>
      </div>
      <div className="px-3 py-2.5">
        <h3 className="font-medium text-ink">{t("cannot")}</h3>
        <p className="mt-1 text-ink">{t("never_approve")}</p>
      </div>
    </div>
  );
}

interface CreateAccessProps {
  busy: boolean;
  suggested: number | null;
  onCreate: (max: number) => void;
}

function CreateAccess({ busy, suggested, onCreate }: CreateAccessProps) {
  const t = useTranslations("agent_access");
  const locale = useLocale();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // O texto fica como foi escrito. Uma máscara que só olha os dígitos transformava "5.000,00" em
  // quinhentos mil, e este é o teto do que um agente pode pedir.
  // Até ser escrito, ele acompanha a sugestão, que chega de novo quando a janela abre.
  const [written, setWritten] = useState<string | null>(null);
  const text = written ?? (suggested ?? DEFAULT_MAX_AMOUNT).toLocaleString(locale);
  const [invalid, setInvalid] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const amount = parseReais(text);
    setInvalid(!amount);
    if (amount) onCreate(amount);
    else inputRef.current?.focus();
  };

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {t("max_amount")}
      </label>
      <p id={`${id}-hint`} className="mt-0.5 text-xs leading-relaxed text-ink-muted">
        {t("max_amount_hint")}
      </p>
      <div className="mt-1.5 flex gap-2">
        <input
          ref={inputRef}
          id={id}
          inputMode="decimal"
          autoComplete="off"
          maxLength={16}
          value={text}
          onChange={(event) => {
            setWritten(event.target.value);
            setInvalid(false);
          }}
          aria-invalid={invalid}
          aria-describedby={`${id}-hint${invalid ? ` ${id}-error` : ""}`}
          className={cn(
            "h-11 min-w-0 flex-1 rounded border bg-surface px-3 text-base tabular-nums text-ink focus:outline-none focus:ring-1 md:text-sm",
            invalid
              ? "border-danger focus:ring-danger"
              : "border-line-control focus:border-navy-ink focus:ring-navy-ink"
          )}
        />
        <Button type="submit" aria-disabled={busy} className="h-11">
          {t("create")}
        </Button>
      </div>
      {invalid && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-danger">
          {t("max_amount_invalid")}
        </p>
      )}
    </form>
  );
}

function Calls({ calls }: { calls: AgentCall[] }) {
  const t = useTranslations("agent_access");
  const locale = useLocale();
  const latest = [...calls].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div>
      <h3 className="text-sm font-medium text-ink">{t("calls")}</h3>
      {latest.length === 0 ? (
        <p className="mt-1 text-sm text-ink-muted">{t("no_calls")}</p>
      ) : (
        <ol className="mt-1.5 divide-y divide-line border-y border-line text-sm">
          {latest.map((call, index) => (
            <li key={`${call.at}-${index}`} className="flex items-baseline gap-3 py-2">
              <time dateTime={call.at} className="shrink-0 text-xs tabular-nums text-ink-muted">
                {formatTime(new Date(call.at), locale)}
              </time>
              <code className="min-w-0 flex-1 break-words font-mono text-xs text-ink">
                {call.tool}
              </code>
              {OUTCOMES.includes(call.outcome) && (
                <span
                  className={cn(
                    "shrink-0 text-xs",
                    call.outcome === "ok" ? "text-ink-muted" : "font-medium text-danger"
                  )}
                >
                  {t(`outcome.${call.outcome}`)}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function ActiveAccess({
  access,
  token,
  busy,
  onRevoke,
}: {
  access: AgentAccess;
  token: string | null;
  busy: boolean;
  onRevoke: () => void;
}) {
  const t = useTranslations("agent_access");
  const locale = useLocale();

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 rounded border border-line px-3 py-2.5">
        <div className="min-w-0 text-sm leading-relaxed">
          <h3 className="font-medium text-ink">{t("active")}</h3>
          <p className="text-ink-muted">
            {access.max_amount !== null && (
              <span className="block">
                {t("limit", { amount: formatMoney(access.max_amount, locale) })}
              </span>
            )}
            {access.expires_at && (
              <span className="block">
                {t("expires", { date: formatDateTime(access.expires_at, locale) ?? "" })}
              </span>
            )}
          </p>
        </div>
        <Button
          variant="secondary"
          aria-disabled={busy}
          onClick={onRevoke}
          className="h-11 shrink-0 border-danger text-danger"
        >
          {t("revoke")}
        </Button>
      </div>

      {token ? (
        <CopyField label={t("token")} value={token} hint={t("token_once")} />
      ) : (
        <p className="text-sm text-ink-muted">{t("token_gone")}</p>
      )}
      <CopyField label={t("url")} value={access.url} />
      <CopyField
        label={t("config")}
        value={clientConfig(access.url, token ?? t("token_placeholder"))}
        hint={t("config_hint")}
      />
      <Calls calls={access.calls} />
    </div>
  );
}

interface AgentAccessSheetProps {
  agent: AgentAccessControl;
  proposal: ProposedAction | null;
  onClose: () => void;
}

/** Conecte sua IA: o acesso que um assistente de fora recebe, e o que ele andou fazendo com ele. */
export function AgentAccessSheet({ agent, proposal, onClose }: AgentAccessSheetProps) {
  const t = useTranslations("agent_access");
  const failureText = useFailureText();
  const bodyRef = useRef<HTMLDivElement>(null);
  const { access, active } = agent;

  // Criar e revogar trocam o conteúdo, e o botão usado some: o foco segue para o que apareceu.
  const shown = useRef(active);
  useEffect(() => {
    if (shown.current === active) return;
    shown.current = active;
    bodyRef.current?.focus({ preventScroll: true });
    // O botão de criar fica no fim da folha. Sem voltar ao começo, em um celular o token, que só
    // aparece esta vez, ficava acima da borda.
    bodyRef.current?.scrollIntoView();
  }, [active]);

  return (
    <Sheet title={t("title")} onClose={onClose}>
      <div
        ref={bodyRef}
        tabIndex={-1}
        // Um nome curto para quando o foco chega aqui: sem ele, o leitor de tela lia a folha inteira.
        role="group"
        aria-label={t(active ? "active" : "title")}
        className="space-y-5 px-4 py-4 focus:outline-none"
      >
        {proposal?.origin === "external_agent" && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded border border-accent/60 bg-accent/5 px-3 py-2.5 text-sm text-ink"
          >
            <p className="min-w-0 flex-1 basis-48">{t("waiting")}</p>
            <Button onClick={onClose} className="h-11">
              {t("see_request")}
            </Button>
          </div>
        )}
        {!active && <p className="text-sm leading-relaxed text-ink">{t("intro")}</p>}
        {agent.failure && (
          <p
            role="alert"
            className="rounded border border-danger/40 bg-danger-tint px-3 py-2 text-sm leading-relaxed text-danger"
          >
            {failureText(agent.failure)}
          </p>
        )}
        {access && active ? (
          <>
            <ActiveAccess
              access={access}
              token={agent.token}
              busy={agent.busy}
              onRevoke={() => void agent.revoke()}
            />
            <Powers scopes={access.scopes} />
          </>
        ) : (
          <>
            <Powers scopes={SCOPES} />
            <CreateAccess
              busy={agent.busy}
              suggested={access?.suggested_max ?? null}
              onCreate={(max) => void agent.create(max)}
            />
          </>
        )}
        <p className="text-xs leading-relaxed text-ink-muted">{t("demo_note")}</p>
      </div>
    </Sheet>
  );
}
