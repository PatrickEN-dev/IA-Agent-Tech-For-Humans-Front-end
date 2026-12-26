import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Tipografia escolhida de propósito: Plex tem números tabulares e tom institucional.
// Os arquivos vêm do npm, e não de `next/font/google`: com ele o build baixa a fonte do
// Google toda vez, e quebra quando o Google não responde.
const plexSans = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Banco Ágil - Assistente Virtual",
  description: "Atendimento digital do Banco Ágil: limite de crédito, câmbio e perfil financeiro.",
};

export const viewport: Viewport = {
  themeColor: "#0f2a4a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={plexSans.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
