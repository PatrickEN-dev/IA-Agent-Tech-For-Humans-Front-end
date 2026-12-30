import type { Metadata } from "next";
import NextLink from "next/link";
import { headers } from "next/headers";
import { hasLocale, type Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { FullPageNotice } from "@/components/ui/FullPageNotice";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { RootDocument } from "./document";

/**
 * A 404 de um endereço que não é de nenhuma página.
 *
 * Com `notFound()` dentro de `[locale]`, o servidor respondia um <html> vazio e o texto só
 * aparecia depois do JavaScript. Aqui ele sai escrito. O preço é ficar fora do layout, sem o
 * segmento `[locale]`: o idioma vem do cabeçalho que o proxy do next-intl põe no pedido, e o link
 * não é o do next-intl, que procuraria o idioma sozinho e não acharia.
 */
async function requestLocale(): Promise<Locale> {
  const locale = (await headers()).get("x-next-intl-locale");
  return hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: await requestLocale(), namespace: "not_found" });
  return { title: t("title") };
}

export default async function GlobalNotFound() {
  const locale = await requestLocale();
  const t = await getTranslations({ locale, namespace: "not_found" });
  return (
    <RootDocument locale={locale}>
      <FullPageNotice title={t("title")} text={t("text")}>
        <NextLink
          href={getPathname({ href: "/", locale })}
          className="inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-navy-ink underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
        >
          {t("back")}
        </NextLink>
      </FullPageNotice>
    </RootDocument>
  );
}
