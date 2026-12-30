import type { MetadataRoute } from "next";
import { languageAlternates, siteUrl } from "@/i18n/metadata";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** Páginas públicas, sem o prefixo de idioma. Uma página nova entra aqui. */
const PATHS = ["/", "/how-it-works", "/review"];

export default function sitemap(): MetadataRoute.Sitemap {
  const absolute = (path: string) => new URL(path, siteUrl()).toString();

  return PATHS.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: absolute(getPathname({ href: path, locale })),
      alternates: {
        languages: Object.fromEntries(
          Object.entries(languageAlternates(path)).map(([lang, href]) => [lang, absolute(href)])
        ),
      },
    }))
  );
}
