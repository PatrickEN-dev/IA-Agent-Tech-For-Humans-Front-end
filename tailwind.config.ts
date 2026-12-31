import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

// Cores vêm dos tokens em globals.css.
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/components/**/*.{ts,tsx}", "./src/app/**/*.{ts,tsx}"],
  darkMode: ["selector", '[data-theme="dark"]'],
  // No toque, o `:hover` gruda no que foi tocado: a resposta chegava, e o botão que aparecia sob o
  // dedo já nascia destacado, como se tivesse sido escolhido.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    // `bubble` é o canto de um balão, e `tail` o canto do lado de quem fala. `window` é a janela da conversa.
    borderRadius: {
      none: "0",
      tail: "0.375rem",
      DEFAULT: "0.75rem",
      lg: "1rem",
      bubble: "1.25rem",
      window: "1.5rem",
      full: "9999px",
    },
    // A fonte tem dois pesos. Substitui a escala: `font-medium` cairia no 400 sem avisar.
    fontWeight: {
      normal: "400",
      semibold: "600",
      bold: "600",
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "Figtree", "system-ui", "Arial", "sans-serif"],
      },
      // Nada menor que 14 px, a não ser a hora de um balão (`xs`) e as três linhas de apoio da conversa (`note`).
      fontSize: {
        xs: ["0.75rem", "1"],
        note: ["0.8125rem", "1.35"],
        sm: ["0.875rem", "1.45"],
        md: ["0.9375rem", "1.45"],
        base: ["1rem", "1.4"],
        lg: ["1.0625rem", "1.4"],
        xl: ["1.25rem", { lineHeight: "1.25", letterSpacing: "-0.01em" }],
        "2xl": ["1.375rem", { lineHeight: "1.25", letterSpacing: "-0.01em" }],
        "3xl": ["1.5rem", { lineHeight: "1.2", letterSpacing: "-0.012em" }],
        "4xl": ["1.75rem", { lineHeight: "1.15", letterSpacing: "-0.015em" }],
        "5xl": ["2rem", { lineHeight: "1.15", letterSpacing: "-0.018em" }],
        "6xl": ["2.25rem", { lineHeight: "1.12", letterSpacing: "-0.02em" }],
      },
      boxShadow: {
        window: "0 24px 60px -32px rgb(13 20 32 / 0.35)",
        float: "0 4px 14px rgb(13 20 32 / 0.16)",
        menu: "0 16px 40px rgb(13 20 32 / 0.2)",
      },
      spacing: {
        gutter: "var(--gutter)",
      },
      colors: {
        stage: token("stage"),
        page: token("page"),
        bubble: token("bubble"),
        sent: {
          DEFAULT: token("sent"),
          ink: token("sent-ink"),
          meta: token("sent-meta"),
        },
        ink: {
          DEFAULT: token("ink"),
          2: token("ink-2"),
        },
        quiet: token("quiet"),
        line: token("line"),
        control: token("control"),
        field: token("field"),
        pen: token("pen"),
        action: {
          DEFAULT: token("action"),
          hover: token("action-hover"),
          ink: token("action-ink"),
        },
        track: token("track"),
        band: token("band"),
        yes: token("yes"),
        fail: token("fail"),
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" } },
        // Um balão novo sobe até o lugar.
        rise: { from: { opacity: "0", transform: "translateY(8px)" } },
        // O balão de espera cresce e vira a resposta: as medidas de partida são as dele.
        grow: {
          from: {
            clipPath: "inset(0 calc(100% - 4.4rem) calc(100% - 2.3rem) 0 round 1.25rem 1.25rem 1.25rem 0.375rem)",
          },
          to: { clipPath: "inset(0 0 0 0 round 1.25rem 1.25rem 1.25rem 0.375rem)" },
        },
        dot: { "0%, 60%, 100%": { opacity: "0.3" }, "30%": { opacity: "1" } },
        // A barra do limite se enche, e a marca do pedido desliza até o lugar.
        fill: { from: { width: "0" } },
        slide: { from: { left: "0" } },
        "sheet-up": { from: { opacity: "0", transform: "translateY(60px)" } },
        "sheet-side": { from: { opacity: "0", transform: "translateX(40px)" } },
      },
      animation: {
        "fade-in": "fade-in 160ms ease-out both",
        // A espera curta não mostra nada: três pontinhos que piscam e somem parecem defeito.
        "late-in": "fade-in 160ms 300ms ease-out both",
        rise: "rise 180ms ease-out both",
        grow: "grow 240ms ease-out both",
        dot: "dot 1s infinite",
        fill: "fill 500ms ease-out both",
        slide: "slide 500ms ease-out both",
        "sheet-up": "sheet-up 240ms ease-out both",
        "sheet-side": "sheet-side 240ms ease-out both",
      },
    },
  },
  plugins: [
    plugin(({ addVariant }) => {
      // Celular deitado, ou em pé com o teclado aberto: sobra largura e falta altura. Em `em`, que em
      // uma media query é a letra escolhida no navegador: quem usa letra grande também fica sem altura.
      addVariant("short", "@media (max-height: 31.25em)");
      // A mesma falta de altura com a letra do navegador muito aumentada. É uma medida do contêiner, e em
      // `em`, para valer também quando quem aumenta a letra é a página ou uma extensão, e não o navegador.
      addVariant("cramped", "@media (max-height: 31.25em) { @container (max-width: 34em) }");
      addVariant("touch", "@media (pointer: coarse)");
      // Cabem duas colunas no lugar em que o cartão está, seja a conversa, a mesa de crédito ou uma folha.
      addVariant("roomy", "@container (min-width: 28rem)");
      // Sobra largura no lugar em que se está, contada em letras: com elas em 200%, a mesma tela é estreita.
      addVariant("wide", "@container (min-width: 46rem)");
      // Na conversa, quem falou e quando cabem na margem, ao lado do que foi dito. A largura é contada em
      // letras: com elas em 200% não cabem, por maior que seja a tela.
      addVariant("beside", "@media (min-width: 768px) { @container (min-width: 26em) }");
    }),
  ],
};
export default config;
