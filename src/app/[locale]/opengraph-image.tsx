import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { DEFAULT_COUNTRY } from "@/lib/country/table";
import { formatMoney } from "@/lib/format";

/**
 * Cartão que aparece quando o link é colado no LinkedIn ou no WhatsApp, um por idioma.
 *
 * É a janela da conversa, com o pedido do primeiro exemplo e a resposta dele: quem abre o link encontra na tela
 * os mesmos valores.
 */

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Cimbre";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

const DENIED = {
  BR: { limit: 500, ceiling: 1_000, requested: 15_000 },
  US: { limit: 300, ceiling: 500, requested: 5_000 },
};

// O gerador de imagem não lê o CSS do app: as cores repetem os tokens de globals.css, no tema claro.
const STAGE = "#e4eaf2";
const PAGE = "#ffffff";
const LINE = "#dce2ea";
const BUBBLE = "#eef2f7";
const SENT = "#0a50e8";
const INK = "#0d1420";
const INK_2 = "#556072";
const FAIL = "#b93027";
const TRACK = "#d3dbe5";
const BAND = "#9ba8b9";

/** Ele também não lê woff2: são os arquivos do @fontsource/figtree convertidos para ttf. */
const figtree = async (weight: 400 | 600) => ({
  name: "Figtree",
  weight,
  data: await readFile(join(process.cwd(), `src/assets/share-image/figtree-${weight}.ttf`)),
});

const BAR = { width: 640, height: 40 };

/** A barra do balão da recusa, em pixels: o limite, o teto e, em vermelho, o pedido. */
function Bar({ limit, ceiling, requested }: (typeof DENIED)["BR"]) {
  const at = (value: number) => (BAR.width * value) / (requested * 1.06);
  return (
    <svg {...BAR} viewBox={`0 0 ${BAR.width} ${BAR.height}`}>
      <rect y="12" width={BAR.width} height="16" rx="8" fill={TRACK} />
      <rect y="12" width={at(ceiling)} height="16" rx="8" fill={BAND} />
      <rect y="12" width={at(limit)} height="16" rx="8" fill={INK} />
      <rect x={at(requested) - 8} width="16" height="40" fill={BUBBLE} />
      <rect x={at(requested) - 4} width="8" height="40" rx="4" fill={FAIL} />
    </svg>
  );
}

export default async function OpenGraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: requested } = await params;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "meta" });

  const country = DEFAULT_COUNTRY[locale];
  const denied = DENIED[country];
  const money = (value: number) => formatMoney(value, locale, country);

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        padding: "44px 100px",
        fontFamily: "Figtree",
        color: INK,
        backgroundColor: STAGE,
      }}
    >
      <div
        style={{ display: "flex", flexDirection: "column", flex: 1, borderRadius: 40, backgroundColor: PAGE }}
      >
        <div
          style={{ display: "flex", alignItems: "center", gap: 20, height: 116, padding: "0 36px", borderBottom: `2px solid ${LINE}` }}
        >
          {/* O símbolo da marca (ver BrandSymbol). */}
          <svg width="55.6" height="56" viewBox="0 0 97.26 98" fill={INK}>
            <path d="M0 98V40.09A40.09 40.09 0 0 1 80.18 40.09V40.09H59.39V40.09A19.3 19.3 0 0 0 20.79 40.09V98Z" />
            <path d="M28.21 55.3A19.3 19.3 0 0 0 57.91 47.52H80.18L97.26 98H28.21Z" />
          </svg>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 36, fontWeight: 600, lineHeight: 1.15 }}>Cimbre</div>
            <div style={{ display: "flex", fontSize: 26, lineHeight: 1.25, color: INK_2 }}>{t("og_role")}</div>
          </div>
        </div>

        <div
          style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", gap: 22, padding: "0 36px" }}
        >
          <div
            style={{ display: "flex", alignSelf: "flex-end", padding: "19px 30px 21px", borderRadius: "40px 40px 12px 40px", fontSize: 35, lineHeight: 1.3, color: PAGE, backgroundColor: SENT }}
          >
            {t("og_ask", { amount: money(denied.requested) })}
          </div>
          <div
            style={{ display: "flex", flexDirection: "column", alignSelf: "flex-start", padding: "26px 34px 28px", borderRadius: "40px 40px 40px 12px", backgroundColor: BUBBLE }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 32, fontWeight: 600, lineHeight: 1.2, color: FAIL }}>
              <svg width="36" height="36" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="12" fill={FAIL} />
                <path d="M16.1 7.9 7.9 16.1M7.9 7.9l8.2 8.2" stroke={PAGE} strokeWidth="2.5" strokeLinecap="round" />
              </svg>
              {t("og_denied")}
            </div>
            <div style={{ display: "flex", margin: "4px 0 18px", fontSize: 58, fontWeight: 600, lineHeight: 1.2, letterSpacing: "-0.01em" }}>
              {money(denied.requested)}
            </div>
            <Bar {...denied} />
            <div
              style={{ display: "flex", justifyContent: "space-between", width: BAR.width, marginTop: 12, fontSize: 31, lineHeight: 1.3 }}
            >
              <div style={{ display: "flex", color: INK_2 }}>{t("og_ceiling")}</div>
              <div style={{ display: "flex", fontWeight: 600 }}>{money(denied.ceiling)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    { ...size, fonts: await Promise.all([figtree(400), figtree(600)]) }
  );
}
