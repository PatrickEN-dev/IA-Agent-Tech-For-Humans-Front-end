import localFont from "next/font/local";

// Figtree é redonda e simples, como a letra de um aplicativo de mensagens. Dois pesos bastam.
// Os arquivos vêm do npm, e não de `next/font/google`: com ele o build baixa a fonte do
// Google toda vez, e quebra quando o Google não responde.
export const figtree = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/figtree/files/figtree-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/figtree/files/figtree-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  display: "swap",
  fallback: ["system-ui", "Arial", "sans-serif"],
});
