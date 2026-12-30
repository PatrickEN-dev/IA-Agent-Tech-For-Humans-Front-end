import createNextIntlPlugin from "next-intl/plugin";

const isDev = process.env.NODE_ENV === "development";

/** Origem da API quando ela não é servida por este mesmo endereço (NEXT_PUBLIC_API_URL absoluta). */
const apiOrigin = /^https?:/.test(process.env.NEXT_PUBLIC_API_URL ?? "")
  ? new URL(process.env.NEXT_PUBLIC_API_URL).origin
  : null;

/**
 * Content-Security-Policy.
 *
 * As páginas saem prontas do build, e isso decide a política: um nonce precisa ser novo a cada
 * resposta, o que obrigaria a renderizar no servidor a cada visita e tiraria a tela inicial do
 * ar junto com o back-end. O Next escreve os dados da página em scripts dentro do HTML, então
 * `script-src` precisa de 'unsafe-inline'.
 *
 * O que o resto da política ainda segura:
 * - connect-src, img-src e form-action: fetch, beacon, imagem e formulário só para a nossa origem;
 * - script-src: nenhum arquivo de script de fora;
 * - script-src-attr: nada de onclick="..." vindo de marcação injetada;
 * - base-uri, object-src e frame-ancestors: sem desvio de URL, plugin ou iframe de terceiro.
 *
 * O que ela não segura: um script que já esteja rodando na página ainda pode levar o navegador para
 * outro endereço, com o id da sessão na URL. Nenhuma diretiva em uso impede navegação. A defesa
 * contra isso vem antes: o texto da conversa nunca vira HTML (o ESLint recusa
 * dangerouslySetInnerHTML), então não há por onde um script entrar.
 *
 * Trusted Types (require-trusted-types-for 'script') foi testado e ficou de fora: ele bloqueia o
 * React ao remontar o <html>, e trocar de idioma deixava a página em branco.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  // Em desenvolvimento o React usa eval para mostrar a origem dos erros.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  ["connect-src 'self'", apiOrigin].filter(Boolean).join(" "),
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // A aplicação nunca é legitimamente exibida dentro de um iframe de terceiro.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Nenhum recurso sensível do navegador é usado; negar tudo reduz a superfície.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];

/**
 * Endereço do back-end. O valor é gravado no build: mudar a variável exige um build novo.
 *
 * Em produção na Vercel a falta dela é erro. Sem isso o deploy fica verde e todo visitante vê o
 * chat tentando falar com localhost.
 */
function backendUrl() {
  const url = process.env.BACKEND_URL;
  if (!url && process.env.VERCEL_ENV === "production") {
    throw new Error("BACKEND_URL is required for a production deployment.");
  }
  return url ?? "http://localhost:8000";
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Não anunciar a stack em todo response.
  poweredByHeader: false,

  // Sem isto, `next dev` cria um AGENTS.md na raiz do projeto a cada execução.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // A 404 com o texto já no HTML (ver src/app/global-not-found.tsx).
    globalNotFound: true,
  },

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },

  // O browser chama /api/* na propria origem e o Next repassa ao back-end: sem CORS.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl()}/api/:path*`,
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
