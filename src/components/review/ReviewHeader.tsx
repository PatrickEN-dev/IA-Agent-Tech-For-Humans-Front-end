import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/chat/LanguageSwitcher";
import { ThemeToggle } from "@/components/chat/ThemeToggle";
import { buttonVariants } from "@/components/ui/Button";
import { Wordmark } from "@/components/ui/Wordmark";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * A barra e o aviso de papel trocado.
 *
 * O aviso não fecha: a mesma pessoa pede e aprova, e sem ele a página pareceria dizer que um banco
 * funciona assim.
 */
export function ReviewHeader() {
  const t = useTranslations("review");
  return (
    <header>
      <div className="border-b-2 border-accent bg-navy text-white">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4">
          <Wordmark tone="light" />
          <span className="hidden h-5 w-px bg-white/25 sm:block" aria-hidden="true" />
          <span className="hidden text-sm text-white/80 sm:block">{t("desk")}</span>
          <div className="ml-auto flex items-center gap-3">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </div>
      <div className="border-b border-line bg-accent/10">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5">
          <p className="min-w-0 flex-1 basis-64 text-sm leading-relaxed text-ink">{t("banner")}</p>
          <Link
            href="/"
            className={cn(buttonVariants({ variant: "secondary" }), "h-11")}
          >
            {t("back")}
          </Link>
        </div>
      </div>
    </header>
  );
}
