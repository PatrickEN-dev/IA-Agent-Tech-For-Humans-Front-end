import localFont from "next/font/local";

// Archivo é larga e firme, com o mesmo peso do símbolo, e os números dela se alinham em coluna.
// Os arquivos vêm do npm, e não de `next/font/google`: com ele o build baixa a fonte do
// Google toda vez, e quebra quando o Google não responde.
export const archivo = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource/archivo/files/archivo-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/archivo/files/archivo-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/archivo/files/archivo-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
});
