import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Ficam de fora:
  // - /api, que app/api/[...path] repassa ao back-end: redirecioná-la para /pt/api derruba o chat;
  // - os arquivos internos do Next e da Vercel, e tudo que tem extensão;
  // - a imagem de compartilhamento, cujo endereço não tem extensão mas também é um arquivo.
  matcher: "/((?!api|_next|_vercel|.*opengraph-image|.*\\..*).*)",
};
