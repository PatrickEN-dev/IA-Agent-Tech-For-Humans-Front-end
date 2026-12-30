import { forward } from "@/lib/proxy/forward";

/**
 * Tudo em /api/* segue para o back-end (ver lib/proxy/forward.ts).
 *
 * Em segundos, e escrito como número porque o Next lê este valor sem executar o arquivo. Fica entre o
 * prazo do proxy e o do navegador (ver lib/proxy/timeouts.ts), e cabe em qualquer plano da Vercel.
 */
export const maxDuration = 60;
export const dynamic = "force-dynamic";

function handle(request: Request): Promise<Response> {
  return forward(request, {
    url: process.env.BACKEND_URL?.trim() || "http://localhost:8000",
    secret: process.env.PROXY_SECRET,
  });
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT };
