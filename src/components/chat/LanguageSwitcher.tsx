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
    // O alvo é medido em px: ele é do tamanho de um dedo, e o dedo não cresce com a letra.
    <nav aria-label={t("language")} className="flex">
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
              "grid min-h-[44px] min-w-[44px] place-items-center px-1.5 text-md underline-offset-[0.4em]",
              isActive
                ? "forced-fill font-bold underline decoration-2"
                : "hover:underline"
            )}
          >
            {short}
          </Link>
        );
      })}
    </nav>
  );
}
