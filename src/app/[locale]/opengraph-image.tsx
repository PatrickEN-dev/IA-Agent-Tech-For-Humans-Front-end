import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CSSProperties } from "react";
import { ImageResponse } from "next/og";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { DEFAULT_COUNTRY } from "@/lib/country/table";
import { formatMoney } from "@/lib/format";

/**
 * Cartão que aparece quando o link é colado no LinkedIn ou no WhatsApp, um por idioma.
 *
 * É a resposta do primeiro roteiro, com o cliente do país em que o idioma começa: quem abre o link
 * encontra na tela o mesmo pedido e os mesmos valores.
 */

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Banco Ágil";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

const DENIED = {
  BR: { score: 315, limit: 500, ceiling: 1_000, requested: 15_000 },
  US: { score: 316, limit: 300, ceiling: 500, requested: 5_000 },
};

// O gerador de imagem não lê o CSS do app: as cores repetem os tokens de globals.css, no tema claro.
const DESK = "#d5d9d4";
const PAPER = "#ffffff";
const INK = "#15181b";
const INK_2 = "#454b50";
const PEN = "#143fa6";
const BAND = "#7a8286";
const CONTROL = "#626a6f";

/** A folha sai 40 px para fora da margem, e o texto dela fica na linha do texto da página. */
const MARGIN = 72;
const HANG = 40;
const BAR = { width: size.width - 2 * MARGIN, height: 46 };

/** Ele também não lê woff2: são os arquivos do @fontsource/archivo convertidos para ttf. */
const archivo = async (weight: 400 | 700) => ({
  name: "Archivo",
  weight,
  data: await readFile(join(process.cwd(), `src/assets/share-image/archivo-${weight}.ttf`)),
});

const row = (style: CSSProperties = {}): CSSProperties => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  ...style,
});

const large = (fontSize: number): CSSProperties => ({
  fontSize,
  fontWeight: 700,
  lineHeight: 1.1,
  letterSpacing: "-0.022em",
});

/** A barra do cartão de decisão (ver LimitBar), em pixels. */
function Bar({ limit, ceiling, requested }: (typeof DENIED)["BR"]) {
  const at = (value: number) => (BAR.width * value) / (requested * 1.05);
  const rest = at(ceiling) + 8;
  return (
    <svg {...BAR} viewBox={`0 0 ${BAR.width} ${BAR.height}`}>
      <rect y="9" width={at(ceiling)} height="28" fill={BAND} />
      <rect y="17" width={at(limit)} height="12" fill={INK} />
      <rect
        x={rest + 0.75}
        y="9.75"
        width={BAR.width - rest - 1.5}
        height="26.5"
        fill="none"
        stroke={CONTROL}
        strokeWidth="1.5"
      />
      <rect x={at(requested)} width="7" height="46" fill={PEN} stroke={PAPER} strokeWidth="2" />
    </svg>
  );
}

/** O pedaço da barra, o nome e o valor dele. */
function Amount({ swatch, label, value }: { swatch: CSSProperties; label: string; value: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 22, ...swatch }} />
      <div style={{ display: "flex" }}>{label}</div>
      <div style={{ display: "flex", fontWeight: 700 }}>{value}</div>
    </div>
  );
}

export default async function OpenGraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: requested } = await params;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const t = await getTranslations({ locale });

  const country = DEFAULT_COUNTRY[locale];
  const denied = DENIED[country];
  const money = (value: number) => formatMoney(value, locale, country);

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        padding: `44px ${MARGIN - HANG}px 0`,
        fontFamily: "Archivo",
        color: INK,
        backgroundColor: DESK,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-end", gap: 13, height: 53, padding: `0 ${HANG}px` }}>
        {/* O símbolo da marca (ver BrandSymbol). */}
        <svg width="52.6" height="53" viewBox="0 0 97.26 98" fill={INK}>
          <path d="M0 98V40.09A40.09 40.09 0 0 1 80.18 40.09V40.09H59.39V40.09A19.3 19.3 0 0 0 20.79 40.09V98Z" />
          <path d="M28.21 55.3A19.3 19.3 0 0 0 57.91 47.52H80.18L97.26 98H28.21Z" />
        </svg>
        {/* Sob a linha de base sobram 17% da letra: descendo isso, ela se apoia na base do símbolo. */}
        <div
          style={{ display: "flex", marginBottom: -6.6, fontSize: 39.75, fontWeight: 700, lineHeight: 1, letterSpacing: "-0.012em" }}
        >
          Banco Ágil
        </div>
      </div>

      {/* Uma frase em cada linha, como no título da primeira tela. O espaço que não quebra faz o gerador desenhar
          a frase de uma vez: palavra por palavra, ele errava o tamanho de "negar," e abria um buraco depois. */}
      <div
        style={{ display: "flex", flexDirection: "column", margin: `33px ${HANG}px 28px`, ...large(52), letterSpacing: "-0.024em" }}
      >
        {t("meta.og_tagline")
          .split(/(?<=\.) /)
          .map((sentence) => (
            <div key={sentence} style={{ display: "flex" }}>
              {sentence.replaceAll(" ", "\u00A0")}
            </div>
          ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", flex: 1, paddingTop: 26, backgroundColor: PAPER }}>
        <div style={{ display: "flex", flexDirection: "column", padding: `0 ${HANG}px` }}>
          <div style={row({ fontSize: 25, lineHeight: 1.5, color: INK_2 })}>
            <div style={{ display: "flex" }}>{t("credit.kind.limit_increase")}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 7, height: 25, backgroundColor: PEN }} />
              <div style={{ display: "flex" }}>{t("credit.bar.requested")}</div>
            </div>
          </div>
          <div style={row(large(68))}>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <svg width="58" height="58" viewBox="0 0 58 58">
                <circle cx="29" cy="29" r="29" fill={INK} />
                <path d="M19 19l20 20M39 19l-20 20" stroke={PAPER} strokeWidth="6" strokeLinecap="round" />
              </svg>
              <div style={{ display: "flex" }}>{t("credit.outcome.denied")}</div>
            </div>
            <div style={{ display: "flex", color: PEN }}>{money(denied.requested)}</div>
          </div>
          <div style={{ display: "flex", margin: "34px 0 0" }}>
            <Bar {...denied} />
          </div>
          <div style={row({ fontSize: 27, lineHeight: 1.5 })}>
            <Amount
              swatch={{ height: 10, backgroundColor: INK }}
              label={t("credit.bar.limit")}
              value={money(denied.limit)}
            />
            <Amount
              swatch={{ height: 20, backgroundColor: BAND }}
              label={t("credit.bar.ceiling", { score: denied.score })}
              value={money(denied.ceiling)}
            />
          </div>
        </div>
        <div
          style={row({ height: 64, marginTop: "auto", padding: `0 ${HANG}px`, borderTop: `3px dashed ${CONTROL}`, fontSize: 26 })}
        >
          <div style={{ display: "flex", fontWeight: 700 }}>{t("meta.og_decided")}</div>
          <div style={{ display: "flex", color: INK_2 }}>{t("meta.og_project")}</div>
        </div>
      </div>
    </div>,
    { ...size, fonts: await Promise.all([archivo(400), archivo(700)]) }
  );
}
