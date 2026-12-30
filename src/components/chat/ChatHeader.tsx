"use client";

import { LogOut, Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { ProjectNav } from "@/components/entry/ProjectLinks";
import { BehindTheScenesSwitch } from "@/components/trace/BehindTheScenesSwitch";
import { Button } from "@/components/ui/Button";
import { Wordmark } from "@/components/ui/Wordmark";
import type { ConnectionStatus } from "@/lib/conversation/selectors";
import { ConnectionBadge } from "./ConnectionBadge";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";

interface ChatHeaderProps {
  connection: ConnectionStatus;
  /** Nome do cliente identificado. */
  customerName: string | null;
  /** Ausente enquanto não há atendimento identificado para encerrar. */
  onEndService: (() => void) | null;
  /** Há bastidores para mostrar ou esconder. */
  hasTrace: boolean;
  /** Abre no celular o painel que em tela larga fica ao lado da conversa. */
  onOpenPanel: () => void;
}

/** Barra de aplicação institucional: marca, status do canal, idioma e sessão do cliente. */
export function ChatHeader({
  connection,
  customerName,
  onEndService,
  hasTrace,
  onOpenPanel,
}: ChatHeaderProps) {
  const t = useTranslations("header");

  return (
    <header className="border-b-2 border-accent bg-navy text-white">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:gap-4">
        <Wordmark tone="light" className="max-[359px]:[&>span:last-child]:sr-only" />
        <span className="hidden h-5 w-px bg-white/25 lg:block" aria-hidden="true" />
        <span className="hidden text-sm text-white/80 lg:block">{t("assistant")}</span>

        <div className="ml-auto flex items-center gap-2 text-sm sm:gap-4">
          <ConnectionBadge connection={connection} className="text-white/85" compact />

          {customerName && (
            <span className="hidden items-center gap-2 border-l border-white/25 pl-4 md:inline-flex">
              <span className="text-white/75">{t("customer")}</span>
              <span className="max-w-32 truncate font-medium">{customerName}</span>
            </span>
          )}

          {!customerName && <ProjectNav />}
          {hasTrace && <BehindTheScenesSwitch />}
          <LanguageSwitcher />
          <ThemeToggle />

          {onEndService && (
            <Button
              variant="inverse"
              size="sm"
              onClick={onEndService}
              aria-label={t("end_service")}
              className="max-sm:px-2"
            >
              <LogOut size={14} aria-hidden="true" />
              <span className="hidden lg:inline">{t("end_service")}</span>
            </Button>
          )}

          {/* O alvo invisível em volta dá os 44 px sem engordar a barra. */}
          <Button
            variant="inverse"
            size="sm"
            onClick={onOpenPanel}
            aria-label={t("open_panel")}
            aria-haspopup="dialog"
            className="relative px-2 after:absolute after:-inset-1.5 md:hidden"
          >
            <Menu size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </header>
  );
}
