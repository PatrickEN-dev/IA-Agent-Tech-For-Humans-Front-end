"use client";

import { EllipsisVertical } from "lucide-react";
import { useTranslations } from "next-intl";
import { BrandSymbol } from "@/components/ui/BrandSymbol";
import type { ConnectionStatus } from "@/lib/conversation/selectors";

interface ChatHeaderProps {
  connection: ConnectionStatus;
  /** Nome do cliente identificado. */
  customerName: string | null;
  /** Um agente de fora tem acesso a esta conta agora. */
  agentActive: boolean;
  typing: boolean;
  onOpenMenu: () => void;
}

/** O topo da conversa, como em um aplicativo de mensagens: com quem se fala, e em que pé está. */
export function ChatHeader({
  connection,
  customerName,
  agentActive,
  typing,
  onOpenMenu,
}: ChatHeaderProps) {
  const t = useTranslations("header");
  const tConnection = useTranslations("connection");

  const status =
    connection === "offline"
      ? tConnection("offline")
      : typing
        ? t("typing")
        : agentActive
          ? t("agent")
          : customerName
            ? t("as", { name: customerName })
            : t("role");

  return (
    <header className="flex min-h-[3.75rem] shrink-0 items-center gap-3 border-b border-line pl-[1.125rem] pr-2 short:min-h-[44px]">
      <BrandSymbol className="h-[1.625rem] w-auto shrink-0 short:h-5" />
      <div className="min-w-0 flex-1 short:flex short:items-baseline short:gap-2">
        <p className="text-lg font-semibold leading-tight">Cimbre</p>
        {/* Só a falha é anunciada: "digitando" a cada resposta falaria por cima dela. */}
        <p className="truncate text-note text-ink-2" role={connection === "offline" ? "status" : undefined}>
          {status}
        </p>
      </div>
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label={t("open_menu")}
        aria-haspopup="dialog"
        // Com pouca altura, a letra aumentada não aumenta o botão: o espaço é da conversa.
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-quiet short:h-[44px] short:w-[44px]"
      >
        <EllipsisVertical size={22} aria-hidden="true" />
      </button>
    </header>
  );
}
