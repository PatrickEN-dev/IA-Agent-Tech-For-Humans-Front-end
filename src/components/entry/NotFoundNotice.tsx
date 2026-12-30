import NextLink from "next/link";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { FullPageNotice } from "@/components/ui/FullPageNotice";
import { getPathname } from "@/i18n/navigation";

/**
 * O idioma vem por parâmetro, e o link não é o do next-intl, porque a 404 global roda fora de
 * `[locale]`: lá, quem procura o idioma sozinho não acha.
 */
export async function NotFoundNotice({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "not_found" });
  return (
    <FullPageNotice title={t("title")} text={t("text")}>
      <NextLink
        href={getPathname({ href: "/", locale })}
        className="inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-navy-ink underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
      >
        {t("back")}
      </NextLink>
    </FullPageNotice>
  );
}
