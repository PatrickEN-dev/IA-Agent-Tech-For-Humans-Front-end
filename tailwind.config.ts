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
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "IBM Plex Sans", "Segoe UI", "Helvetica Neue", "Arial", "sans-serif"],
      },
      colors: {
        canvas: token("canvas"),
        surface: {
          DEFAULT: token("surface"),
          muted: token("surface-muted"),
        },
        line: {
          DEFAULT: token("line"),
          strong: token("line-strong"),
          // Contorno de campo de digitação: 3:1 com o fundo, o mínimo para se ver onde escrever.
          control: token("line-control"),
        },
        ink: {
          DEFAULT: token("ink"),
          muted: token("ink-muted"),
        },
        navy: {
          DEFAULT: token("navy"),
          hover: token("navy-hover"),
          tint: token("navy-tint"),
          // O mesmo azul como texto e contorno. Separado do preenchimento porque no tema escuro
          // um precisa clarear e o outro não.
          ink: token("navy-ink"),
        },
        // Cor da marca, igual nos dois temas: o monograma e o item ativo sobre fundo branco.
        brand: "#0f2a4a",
        // Status sobre a barra azul, que não muda com o tema.
        "on-navy": { success: "#4ec286", danger: "#f7968c", waiting: "#d6a854" },
        accent: token("accent"),
        success: token("success"),
        danger: {
          DEFAULT: token("danger"),
          tint: token("danger-tint"),
        },
      },
      borderRadius: {
        DEFAULT: "6px",
        md: "6px",
        lg: "8px",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in 160ms ease-out both",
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
    }),
  ],
};
export default config;
