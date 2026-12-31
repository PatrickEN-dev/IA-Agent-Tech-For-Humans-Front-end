import createNextIntlPlugin from "next-intl/plugin";

const isDev = process.env.NODE_ENV === "development";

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
  "connect-src 'self'",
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
 * O que o proxy de /api precisa em produção (ver src/app/api/[...path]/route.ts). Conferir no build
 * é o que impede um deploy verde em que o chat de todo visitante tenta falar com localhost.
 *
 * Sem PROXY_SECRET o site funciona, mas a API vê todos os visitantes como um só, e um deles pode
 * gastar o limite de uso dos outros. Por isso é um aviso, e não um erro.
 */
if (process.env.VERCEL_ENV === "production") {
  const backend = process.env.BACKEND_URL?.trim() ?? "";
  if (!/^https?:/.test(backend) || !URL.canParse(backend)) {
    throw new Error("BACKEND_URL must be the http(s) address of the API in a production deployment.");
  }
  if (!process.env.PROXY_SECRET?.trim()) {
    console.warn("PROXY_SECRET is not set: every visitor will share one rate limit on the API.");
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Não anunciar a stack em todo response.
  poweredByHeader: false,

  // O site compila sem os arquivos de teste, que o CI confere à parte.
  typescript: { tsconfigPath: "tsconfig.build.json" },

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
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
