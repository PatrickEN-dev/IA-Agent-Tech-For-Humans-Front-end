"use client";

import { LogOut, Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { ProjectNav } from "@/components/site/ProjectLinks";
import { BAR_EDGE, BAR_TOOLS, SiteBar } from "@/components/site/SiteBar";
import { BehindTheScenesSwitch } from "@/components/trace/BehindTheScenesSwitch";
import { Button } from "@/components/ui/Button";
import { Wordmark } from "@/components/ui/Wordmark";
import type { ConnectionStatus } from "@/lib/conversation/selectors";
import { cn } from "@/lib/utils";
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
 * A barra do topo da conversa: marca, falha do canal, idioma e sessão do cliente.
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
        {/* A 320 px a barra não comporta o nome e os botões: fica o símbolo. Com o aviso de fora do ar e o
            botão de sair ao mesmo tempo, a 360 também não. */}
        <Wordmark
          className={cn(
            "max-[359px]:[&>span:last-child]:sr-only",
            onEndService && connection !== "online" && "max-[389px]:[&>span:last-child]:sr-only"
          )}
        />

        <div className={BAR_TOOLS}>
          <ConnectionBadge connection={connection} compact />

          {customerName ? (
            // Abaixo de 900 px, ou com pouca altura, a barra ganharia outra linha.
            <span className="hidden min-w-0 items-baseline gap-1 min-[900px]:inline-flex min-[900px]:short:hidden">
              <span className="text-ink-2">{t("customer")}</span>
              <span className="max-w-32 truncate font-semibold">{customerName}</span>
            </span>
          ) : (
            <ProjectNav current="assistant" />
          )}

          {hasTrace && <BehindTheScenesSwitch className="max-md:hidden" />}
          <LanguageSwitcher />
          <ThemeToggle className={cn("max-md:hidden", !onEndService && BAR_EDGE)} />

          {onEndService && (
            <Button
              variant="secondary"
              onClick={onEndService}
              aria-label={t("end_service")}
              // Onde falta lugar fica só o desenho, sem o contorno, como o do menu ao lado.
              className="px-3.5 max-md:min-h-[44px] max-md:w-[44px] max-md:border-transparent max-md:px-0 cramped:min-h-[44px] cramped:w-[44px] cramped:border-transparent cramped:px-0"
            >
              <LogOut
                size={19}
                className="translate-y-[3px] md:hidden md:cramped:block"
                aria-hidden="true"
              />
              <span className="max-md:hidden cramped:hidden">{t("end_service")}</span>
            </Button>
          )}

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label={t("open_menu")}
            aria-haspopup="dialog"
            className={cn(
              "grid h-[44px] w-[44px] place-items-center rounded hover:bg-quiet md:hidden",
              BAR_EDGE
            )}
          >
            <Menu size={22} className="translate-y-[3px]" aria-hidden="true" />
          </button>
        </div>
      </SiteBar>
    </header>
  );
}
