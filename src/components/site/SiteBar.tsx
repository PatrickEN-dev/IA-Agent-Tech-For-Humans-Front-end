import type { ReactNode } from "react";

/** A barra institucional do topo, igual em todas as páginas. O que entra nela é de cada uma. */
export function SiteBar({ children }: { children: ReactNode }) {
  return (
    // O tamanho da barra em relação à letra é o que diz se tudo cabe em uma linha (ver `cramped`).
    <div className="border-b-2 border-accent bg-navy text-white [container-type:inline-size]">
      {/* Altura mínima, e não fixa: com a letra do navegador em 200% os botões descem para uma segunda
          linha, em vez de empurrar a página para o lado. */}
      <div className="mx-auto flex min-h-14 w-full max-w-6xl flex-wrap items-center gap-x-3 px-4 py-1.5 short:min-h-11 short:py-0 cramped:min-h-0 cramped:py-0.5 sm:gap-x-4">
        {children}
      </div>
    </div>
  );
}
