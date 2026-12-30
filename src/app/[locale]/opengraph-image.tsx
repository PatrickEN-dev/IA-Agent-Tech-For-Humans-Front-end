import { ImageResponse } from "next/og";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";

/** Cartão que aparece quando o link é colado no LinkedIn ou no WhatsApp, um por idioma. */

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Banco Ágil";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function OpenGraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: requested } = await params;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const t = await getTranslations({ locale });

  // O gerador de imagem não lê o CSS do app: as cores repetem os tokens de globals.css.
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        color: "white",
        backgroundColor: "#0f2a4a",
        borderBottom: "16px solid #b8862e",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 40 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 80,
            height: 80,
            borderRadius: 12,
            backgroundColor: "white",
            color: "#0f2a4a",
            fontSize: 34,
          }}
        >
          BA
        </div>
        <div style={{ display: "flex" }}>Banco Ágil</div>
      </div>
      {/* Uma frase por linha: a quebra automática deixava "confirm." sozinho embaixo. */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 72,
          lineHeight: 1.15,
          letterSpacing: -2,
        }}
      >
        {t("meta.og_tagline")
          .split(/(?<=\.) /)
          .map((sentence) => (
            <div key={sentence} style={{ display: "flex" }}>
              {sentence}
            </div>
          ))}
      </div>
      <div style={{ display: "flex", fontSize: 30, color: "rgba(255,255,255,0.8)" }}>
        {t("meta.og_caption")}
      </div>
    </div>,
    size
  );
}
