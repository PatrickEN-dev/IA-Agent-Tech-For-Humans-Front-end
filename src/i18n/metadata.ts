import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getPathname } from "./navigation";
import { routing } from "./routing";

const OPEN_GRAPH_LOCALE: Record<Locale, string> = { "pt-BR": "pt_BR", en: "en_US" };

/** Endereço público do site, para links absolutos de compartilhamento. */
export function siteUrl(): URL {
  const { NEXT_PUBLIC_SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  if (NEXT_PUBLIC_SITE_URL) return new URL(NEXT_PUBLIC_SITE_URL);
  if (VERCEL_PROJECT_PRODUCTION_URL) return new URL(`https://${VERCEL_PROJECT_PRODUCTION_URL}`);
  return new URL("http://localhost:3000");
}

/** O mesmo caminho em cada idioma. `x-default` é o endereço sem prefixo, que escolhe pelo navegador. */
export function languageAlternates(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(
      routing.locales.map((locale) => [locale, getPathname({ href: path, locale })])
    ),
    "x-default": path,
  };
}

/** Metadados de uma página: canônico, hreflang e cartão de compartilhamento no idioma dela. */
export function pageMetadata(page: {
  locale: Locale;
  path: string;
  title: string;
  description: string;
}): Metadata {
  const { locale, path, title, description } = page;
  const url = getPathname({ href: path, locale });
  // Só a página inicial está na mesma pasta da imagem. Nas outras, declarar `openGraph` apaga a que
  // viria de cima, e o link seria compartilhado sem cartão.
  const image = {
    url: `${getPathname({ href: "/", locale })}/opengraph-image`,
    width: 1200,
    height: 630,
    alt: "Banco Ágil",
  };

  return {
    title,
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: {
      type: "website",
      siteName: "Banco Ágil",
      title,
      description,
      url,
      images: [image],
      locale: OPEN_GRAPH_LOCALE[locale],
      alternateLocale: routing.locales
        .filter((other) => other !== locale)
        .map((other) => OPEN_GRAPH_LOCALE[other]),
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
