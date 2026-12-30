"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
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
}

/** Barra de aplicação institucional: marca, status do canal, idioma e sessão do cliente. */
export function ChatHeader({ connection, customerName, onEndService, hasTrace }: ChatHeaderProps) {
  const t = useTranslations("header");

  return (
    <header className="border-b-2 border-accent bg-navy text-white">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4">
        {/* A 320 px a barra não comporta o nome e todos os botões: fica o monograma. */}
        <Wordmark
          tone="light"
          className={hasTrace ? "max-[359px]:[&>span:last-child]:sr-only" : undefined}
        />
        <span className="hidden h-5 w-px bg-white/25 lg:block" aria-hidden="true" />
        <span className="hidden text-sm text-white/80 lg:block">{t("assistant")}</span>

        <div className="ml-auto flex items-center gap-3 text-sm sm:gap-4">
          <ConnectionBadge connection={connection} className="text-white/85" compact />

          {customerName && (
            <span className="hidden items-center gap-2 border-l border-white/25 pl-4 md:inline-flex">
              <span className="text-white/75">{t("customer")}</span>
              <span className="max-w-32 truncate font-medium">{customerName}</span>
            </span>
          )}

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
        </div>
      </div>
    </header>
  );
}
