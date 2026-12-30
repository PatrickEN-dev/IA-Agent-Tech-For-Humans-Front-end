"use client";

import { LogOut, Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { ProjectNav } from "@/components/site/ProjectLinks";
import { SiteBar } from "@/components/site/SiteBar";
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
  /** Abre no celular o menu, com o painel que em tela larga fica ao lado da conversa. */
  onOpenMenu: () => void;
}

/**
 * A barra do topo da conversa: marca, status do canal, idioma e sessão do cliente.
 *
 * Abaixo de 768 px ela só guarda o que se usa a qualquer momento. O tema, os bastidores e os links
 * do projeto passam para o menu (ver ChatMenu).
 */
export function ChatHeader({
  connection,
  customerName,
  onEndService,
  hasTrace,
  onOpenMenu,
}: ChatHeaderProps) {
  const t = useTranslations("header");

  return (
    <header>
      <SiteBar>
        {/* A 320 px a barra não comporta o nome e os botões: fica o monograma. */}
        <Wordmark tone="light" className="max-[359px]:[&>span:last-child]:sr-only" />
        <span className="hidden h-5 w-px bg-white/25 lg:block" aria-hidden="true" />
        <span className="hidden text-sm text-white/80 lg:block">{t("assistant")}</span>

        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm sm:gap-x-4">
          <ConnectionBadge connection={connection} className="text-white/85" compact onNavy />

          {customerName ? (
            // Com pouca altura a barra não pode ganhar outra linha, e o painel ao lado já diz quem é.
            <span className="hidden items-center gap-2 border-l border-white/25 pl-4 md:inline-flex md:short:hidden">
              <span className="text-white/75">{t("customer")}</span>
              <span className="max-w-32 truncate font-medium">{customerName}</span>
            </span>
          ) : (
            <ProjectNav current="assistant" />
          )}

          {hasTrace && <BehindTheScenesSwitch className="max-md:hidden" />}
          <LanguageSwitcher />
          <ThemeToggle className="max-md:hidden" />

          {onEndService && (
            <Button
              variant="inverse"
              size="sm"
              onClick={onEndService}
              aria-label={t("end_service")}
              // O alvo invisível em volta dá os 44 px sem engordar a barra.
              className="relative after:absolute after:-inset-1.5 max-sm:px-2"
            >
              <LogOut size={14} aria-hidden="true" />
              <span className="hidden lg:inline">{t("end_service")}</span>
            </Button>
          )}

          <Button
            variant="inverse"
            size="sm"
            onClick={onOpenMenu}
            aria-label={t("open_menu")}
            aria-haspopup="dialog"
            className="relative px-2 after:absolute after:-inset-1.5 md:hidden"
          >
            <Menu size={16} aria-hidden="true" />
          </Button>
        </div>
      </SiteBar>
    </header>
  );
}
