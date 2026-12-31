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
    // Canto só em botão e campo. Substitui a escala inteira: `rounded-lg` e os outros não existem mais.
    borderRadius: {
      none: "0",
      DEFAULT: "2px",
      full: "9999px",
    },
    // A fonte tem três pesos. Substitui a escala: `font-medium` cairia no 400 sem avisar.
    fontWeight: {
      normal: "400",
      semibold: "600",
      bold: "700",
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "Archivo", "Arial", "sans-serif"],
      },
      // Nada menor que 14 px. De `2xl` para cima é título, com as letras mais juntas.
      fontSize: {
        sm: ["0.875rem", "1.45"],
        md: ["0.9375rem", "1.45"],
        base: ["1rem", "1.5"],
        lg: ["1.0625rem", "1.4"],
        xl: ["1.25rem", { lineHeight: "1.25", letterSpacing: "-0.012em" }],
        "2xl": ["1.375rem", { lineHeight: "1.25", letterSpacing: "-0.012em" }],
        "3xl": ["1.625rem", { lineHeight: "1.2", letterSpacing: "-0.018em" }],
        "4xl": ["1.875rem", { lineHeight: "1.3", letterSpacing: "-0.022em" }],
        "5xl": ["2.5rem", { lineHeight: "1.15", letterSpacing: "-0.022em" }],
        "6xl": ["2.625rem", { lineHeight: "1.08", letterSpacing: "-0.024em" }],
      },
      spacing: {
        gutter: "var(--gutter)",
      },
      colors: {
        page: token("page"),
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
        band: token("band"),
        yes: token("yes"),
        fail: token("fail"),
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        // Uma espera curta não muda a cara do botão: ele só fica tracejado se ela durar.
        "hold-look": {
          from: {
            borderStyle: "solid",
            borderColor: "rgb(var(--ink))",
            color: "rgb(var(--ink))",
          },
        },
      },
      animation: {
        "fade-in": "fade-in 160ms ease-out both",
        "hold-look": "hold-look 1ms 600ms backwards",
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
