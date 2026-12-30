import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { siteUrl } from "@/i18n/metadata";
import { routing } from "@/i18n/routing";
import { plexSans } from "../fonts";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { metadataBase: siteUrl(), title: t("title"), description: t("description") };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f2a4a" },
    { media: "(prefers-color-scheme: dark)", color: "#224876" },
  ],
  width: "device-width",
  initialScale: 1,
};

/** Os dois idiomas saem prontos do build: a página abre mesmo com o back-end dormindo. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: o theme.js põe data-theme aqui antes de o React chegar.
    <html lang={await getLocale()} className={plexSans.variable} suppressHydrationWarning>
      <head>
        {/* Bloqueante de propósito: precisa decidir o tema antes da primeira pintura. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme.js" />
      </head>
      <body className="font-sans">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
