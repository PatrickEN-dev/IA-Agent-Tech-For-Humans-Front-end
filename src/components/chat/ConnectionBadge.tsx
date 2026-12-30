"use client";

import { CloudOff } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ConnectionStatus } from "@/lib/conversation/selectors";
import { cn } from "@/lib/utils";

const DOT = {
  connecting: "bg-accent animate-pulse",
  online: "bg-success",
};

// A barra do topo é azul nos dois temas, e o verde e o vermelho do tema claro somem nela.
const DOT_ON_NAVY = {
  connecting: "bg-on-navy-waiting animate-pulse",
  online: "bg-on-navy-success",
};

interface ConnectionBadgeProps {
  connection: ConnectionStatus;
  /** Em tela estreita, ou deitada com a letra grande, mostra só o sinal; o texto continua disponível para leitor de tela. */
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
      {connection === "offline" ? (
        // Uma forma própria, e não só outra cor: no celular o sinal vem sem o texto, e quem não
        // distingue verde de vermelho veria o mesmo ponto de sempre.
        <CloudOff
          size={14}
          className={cn("shrink-0", onNavy ? "text-on-navy-danger" : "text-danger")}
          aria-hidden="true"
        />
      ) : (
        <span
          className={cn(
            "h-2 w-2 shrink-0 rounded-full forced-color-adjust-none",
            (onNavy ? DOT_ON_NAVY : DOT)[connection]
          )}
          aria-hidden="true"
        />
      )}
      <span className={cn(compact && "max-sm:sr-only cramped:sr-only")}>{t(connection)}</span>
    </span>
  );
}
