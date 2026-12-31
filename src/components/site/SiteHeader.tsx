import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/chat/LanguageSwitcher";
import { ThemeToggle } from "@/components/chat/ThemeToggle";
import { Wordmark } from "@/components/ui/Wordmark";
import { Link } from "@/i18n/navigation";
import { ArrivalFocus } from "./ArrivalFocus";
import { ProjectNav, type PageId } from "./ProjectLinks";
import { SiteBar } from "./SiteBar";

/** O topo das páginas fora da conversa, com a volta para ela. */
export function SiteHeader({ current }: { current: PageId }) {
  const t = useTranslations("entry.project");
  return (
    <header>
      <ArrivalFocus />
      <SiteBar>
        <Link href="/" className="relative inline-flex after:absolute after:-inset-x-2 after:-inset-y-2.5">
          <Wordmark />
        </Link>
        <ProjectNav current={current} />
        {/* O desenho, e não a área de toque, fica na linha da margem da página. Em `px`, como ela. */}
        <div className="ml-auto mr-[-12px] flex items-center">
          <LanguageSwitcher />
          <ThemeToggle className="[&>svg]:translate-y-0" />
        </div>
      </SiteBar>
      <div className="px-gutter pt-3">
        <Link href="/" className="link text-md">
          <ArrowLeft size={18} aria-hidden="true" />
          {t("back")}
        </Link>
      </div>
    </header>
  );
}
