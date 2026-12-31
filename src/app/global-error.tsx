"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { FullPageNotice } from "@/components/ui/FullPageNotice";
import { applyTheme } from "@/lib/theme";
import type { Locale } from "@/types/api";
import { archivo } from "./fonts";
import "./globals.css";

/**
 * Cópia de `crash` dos catálogos, conferida por global-error.test.tsx.
 *
 * Esta tela aparece quando a falha derrubou o layout, e com ele as traduções. Importar os dois
 * catálogos aqui os mandaria para o navegador em toda página.
 */
const TEXT: Record<Locale, { title: string; text: string; retry: string }> = {
  "pt-BR": {
    title: "Esta tela parou de funcionar",
    text: "Foi uma falha nossa. Sua conversa continua salva no servidor.",
    retry: "Tentar novamente",
  },
  en: {
    title: "This screen stopped working",
    text: "That was our fault. Your conversation is still saved on the server.",
    retry: "Try again",
  },
};

const neverChanges = () => () => {};
const localeFromUrl = (): Locale => (/^\/en(\/|$)/.test(window.location.pathname) ? "en" : "pt-BR");

export default function GlobalError() {
  const locale = useSyncExternalStore(neverChanges, localeFromUrl, () => "pt-BR" as const);
  const { title, text, retry } = TEXT[locale];

  // O <html> é novo: o theme.js não roda de novo, e a fonte precisa ser dita outra vez.
  useLayoutEffect(applyTheme, []);

  return (
    <html lang={locale} className={archivo.variable} suppressHydrationWarning>
      <head>
        <title>{title}</title>
      </head>
      <body className="font-sans">
        <FullPageNotice title={title} text={text} role="alert">
          <Button onClick={() => window.location.reload()}>{retry}</Button>
        </FullPageNotice>
      </body>
    </html>
  );
}
