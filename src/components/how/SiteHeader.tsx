import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/chat/LanguageSwitcher";
import { ThemeToggle } from "@/components/chat/ThemeToggle";
import { Wordmark } from "@/components/ui/Wordmark";
import { Link } from "@/i18n/navigation";

const FOCUS = "rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-white";

/** A barra do chat sem o que só faz sentido em um atendimento. */
export function SiteHeader() {
  const t = useTranslations("how");
  return (
    <header className="border-b-2 border-accent bg-navy text-white">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4">
        <Link href="/" className={`${FOCUS} flex h-11 items-center`}>
          <Wordmark tone="light" />
        </Link>
        <div className="ml-auto flex items-center gap-3 text-sm sm:gap-4">
          <Link
            href="/"
            className={`${FOCUS} hidden h-11 items-center underline-offset-4 hover:underline sm:flex`}
          >
            {t("open_assistant")}
          </Link>
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
