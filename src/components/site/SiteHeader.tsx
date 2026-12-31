import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/chat/LanguageSwitcher";
import { ThemeToggle } from "@/components/chat/ThemeToggle";
import { Wordmark } from "@/components/ui/Wordmark";
import { Link } from "@/i18n/navigation";
import { ProjectNav, type PageId } from "./ProjectLinks";
import { BAR_EDGE, BAR_TOOLS, SiteBar } from "./SiteBar";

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
        <Link href="/" className="relative inline-flex after:absolute after:-inset-x-2 after:-inset-y-2.5">
          <Wordmark />
        </Link>
        <div className={BAR_TOOLS}>
          <ProjectNav current={current} />
          <LanguageSwitcher />
          <ThemeToggle className={BAR_EDGE} />
        </div>
      </SiteBar>
      {children}
    </header>
  );
}
