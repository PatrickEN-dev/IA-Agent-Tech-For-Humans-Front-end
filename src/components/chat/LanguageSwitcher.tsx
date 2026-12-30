"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { Locale } from "@/types/api";

// Cada idioma escrito nele mesmo: quem procura o seu não precisa entender o atual.
const LANGUAGE: Record<Locale, { short: string; name: string }> = {
  "pt-BR": { short: "PT", name: "Português" },
  en: { short: "EN", name: "English" },
};

/**
 * Links de verdade, e não botões: funcionam sem JavaScript, abrem em outra aba e o buscador
 * segue. A conversa continua porque mora fora da página (ver ConversationStore).
 */
export function LanguageSwitcher() {
  const t = useTranslations("header");
  const active = useLocale();
  const pathname = usePathname();

  return (
    <nav aria-label={t("language")} className="flex rounded border border-white/40">
      {routing.locales.map((locale) => {
        const { short, name } = LANGUAGE[locale];
        const isActive = locale === active;
        return (
          <Link
            key={locale}
            href={pathname}
            locale={locale}
            lang={locale}
            hrefLang={locale}
            aria-label={`${short}, ${name}`}
            aria-current={isActive ? "true" : undefined}
            className={cn(
              "relative grid h-[30px] min-w-8 place-items-center px-2 text-xs font-semibold after:absolute after:-inset-y-[7px] after:inset-x-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white",
              isActive ? "forced-fill bg-white text-brand" : "text-white hover:bg-white/10"
            )}
          >
            {short}
          </Link>
        );
      })}
    </nav>
  );
}
