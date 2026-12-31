"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ConnectionStatus } from "@/lib/conversation/selectors";
import { cn } from "@/lib/utils";

interface ConnectionBadgeProps {
  connection: ConnectionStatus;
  /** Na barra do topo. Só se mostra quando há algo a dizer, e em tela estreita fica só o desenho. */
  compact?: boolean;
}

/**
 * Status do canal. Não é região viva: as falhas já são anunciadas na própria conversa.
 *
 * Cada estado tem um desenho, e não só uma cor: no celular a barra o mostra sem o texto.
 */
export function ConnectionBadge({ connection, compact }: ConnectionBadgeProps) {
  const t = useTranslations("connection");
  const isOnline = connection === "online";
  const Icon = connection === "offline" ? AlertCircle : Loader2;

  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1.5",
        connection === "offline" && "font-semibold text-fail",
        connection === "connecting" && "text-ink-2",
        // Sem as letras ao lado, o desenho se apoiaria mais alto que as da barra.
        compact && (isOnline ? "sr-only" : "max-sm:translate-y-[3px]")
      )}
    >
      {!isOnline && (
        <Icon
          size={18}
          className={cn("shrink-0 self-center", connection === "connecting" && "animate-spin")}
          aria-hidden="true"
        />
      )}
      <span className={cn(compact && "max-sm:sr-only cramped:sr-only")}>{t(connection)}</span>
    </span>
  );
}
