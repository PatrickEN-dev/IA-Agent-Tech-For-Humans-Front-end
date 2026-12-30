import type { Metadata } from "next";
import { headers } from "next/headers";
import { hasLocale, type Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { NotFoundNotice } from "@/components/entry/NotFoundNotice";
import { routing } from "@/i18n/routing";
import { RootDocument } from "./document";

/**
 * A 404 de um endereço que não é de nenhuma página.
 *
 * Com `notFound()` dentro de `[locale]`, o servidor respondia um <html> vazio e o texto só
 * aparecia depois do JavaScript. Aqui ele sai escrito. O preço é ficar fora do layout, sem o
 * segmento `[locale]`: o idioma vem do cabeçalho que o proxy do next-intl põe no pedido.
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
  return (
    <RootDocument locale={locale}>
      <NotFoundNotice locale={locale} />
    </RootDocument>
  );
}
