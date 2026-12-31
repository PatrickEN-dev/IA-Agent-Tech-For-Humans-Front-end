import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { siteUrl } from "@/i18n/metadata";
import { routing } from "@/i18n/routing";
import { CountryProvider } from "@/lib/country/CountryProvider";
import { US_MESSAGES } from "@/lib/country/messages";
import { RootDocument } from "../document";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { metadataBase: siteUrl(), title: t("title"), description: t("description") };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e4eaf2" },
    { media: "(prefers-color-scheme: dark)", color: "#04070b" },
  ],
  width: "device-width",
  initialScale: 1,
  // No Android o teclado passa a encolher a página, e não a cobri-la: a conversa inteira continua à
  // vista acima dele. O Safari ignora isto, e lá quem cuida é o useVisibleHeight.
  interactiveWidget: "resizes-content",
};

/** Os dois idiomas saem prontos do build: a página abre mesmo com o back-end dormindo. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/** Um idioma que não existe, como em /foo.txt, é da 404 global. Aqui dentro ele sairia sem texto. */
export const dynamicParams = false;

export default async function LocaleLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <RootDocument locale={locale}>
      <NextIntlClientProvider>
        <CountryProvider us={US_MESSAGES[locale]}>{children}</CountryProvider>
      </NextIntlClientProvider>
    </RootDocument>
  );
}
