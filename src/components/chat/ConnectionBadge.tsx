"use client";

import { useTranslations } from "next-intl";
import type { ConnectionStatus } from "@/lib/conversation/selectors";
import { cn } from "@/lib/utils";

const DOT: Record<ConnectionStatus, string> = {
  connecting: "bg-accent animate-pulse",
  online: "bg-success",
  offline: "bg-danger",
};

// A barra do topo é azul nos dois temas, e o verde e o vermelho do tema claro somem nela.
const DOT_ON_NAVY: Record<ConnectionStatus, string> = {
  connecting: "bg-on-navy-waiting animate-pulse",
  online: "bg-on-navy-success",
  offline: "bg-on-navy-danger",
};

interface ConnectionBadgeProps {
  connection: ConnectionStatus;
  /** Em tela estreita mostra só a cor; o texto continua disponível para leitor de tela. */
  compact?: boolean;
  onNavy?: boolean;
  className?: string;
}

/** Status do canal. Não é região viva: as falhas já são anunciadas na própria conversa. */
export function ConnectionBadge({
  connection,
  compact,
  onNavy,
  className,
}: ConnectionBadgeProps) {
  const t = useTranslations("connection");
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        className={cn("h-2 w-2 rounded-full", (onNavy ? DOT_ON_NAVY : DOT)[connection])}
        aria-hidden="true"
      />
      <span className={cn(compact && "max-sm:sr-only")}>{t(connection)}</span>
    </span>
  );
}
