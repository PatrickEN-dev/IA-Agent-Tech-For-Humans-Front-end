import { defineRouting } from "next-intl/routing";

/**
 * Os dois idiomas do app e os seus endereços.
 *
 * O prefixo é sempre visível (`/pt`, `/en`) para que um link mandado a alguém abra no idioma
 * de quem mandou. Só a raiz `/` escolhe pelo navegador.
 */
export const routing = defineRouting({
  locales: ["pt-BR", "en"],
  defaultLocale: "pt-BR",
  localePrefix: {
    mode: "always",
    prefixes: { "pt-BR": "/pt", en: "/en" },
  },
  // As alternativas de idioma saem no HTML (ver i18n/metadata.ts). Mandá-las também no
  // cabeçalho deixaria duas fontes para a mesma informação.
  alternateLinks: false,
});
