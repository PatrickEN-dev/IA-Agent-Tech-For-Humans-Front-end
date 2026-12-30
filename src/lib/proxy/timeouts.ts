/**
 * Quem desiste primeiro de uma resposta que não vem.
 *
 * A API gratuita dorme quando ninguém usa e leva cerca de 35 segundos para acordar, no meio de uma
 * chamada qualquer. Cada camada espera um pouco mais que a de dentro, para que a resposta que
 * explica a demora chegue a quem pediu:
 *
 * 1. o proxy desiste em 50 s, com folga sobre os 35, e responde 504 com o formato da API;
 * 2. a Vercel encerraria a função em 60 s (`maxDuration` em app/api/[...path]/route.ts), com uma
 *    página de erro dela. Sobram 10 s para a própria função acordar;
 * 3. o navegador desiste em 65 s. Se desistisse antes, a tela diria "demorou" quando a resposta
 *    certa, "o servidor está iniciando", já estava a caminho.
 */
export const UPSTREAM_TIMEOUT_MS = 50_000;
export const CLIENT_TIMEOUT_MS = 65_000;
