import type { ReactNode } from "react";
import type { Locale } from "next-intl";
import { plexSans } from "./fonts";
import "./globals.css";

/** O <html> de todas as páginas, inclusive da 404, que o Next desenha fora do layout. */
export function RootDocument({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    // suppressHydrationWarning: o theme.js põe data-theme aqui antes de o React chegar.
    <html lang={locale} className={plexSans.variable} suppressHydrationWarning>
      <head>
        {/* Bloqueante de propósito: precisa decidir o tema antes da primeira pintura. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme.js" />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
