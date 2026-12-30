import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/chat/LanguageSwitcher";
import { ThemeToggle } from "@/components/chat/ThemeToggle";
import { Wordmark } from "@/components/ui/Wordmark";
import { Link } from "@/i18n/navigation";
import { ProjectNav, type PageId } from "./ProjectLinks";
import { SiteBar } from "./SiteBar";

interface SiteHeaderProps {
  current: PageId;
  /** Um aviso da página inteira, abaixo da barra. */
  children?: ReactNode;
}

/** O topo das páginas fora da conversa. O da conversa tem mais a mostrar (ver ChatHeader). */
export function SiteHeader({ current, children }: SiteHeaderProps) {
  return (
    <header>
      <SiteBar>
        <Link
          href="/"
          className="flex h-11 items-center rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <Wordmark tone="light" />
        </Link>
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 sm:gap-x-4">
          <ProjectNav current={current} />
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </SiteBar>
      {children}
    </header>
  );
}
