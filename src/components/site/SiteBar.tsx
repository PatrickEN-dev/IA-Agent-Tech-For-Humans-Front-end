import type { ReactNode } from "react";

/** A barra do topo das páginas fora da conversa, com a altura da barra dela. */
export function SiteBar({ children }: { children: ReactNode }) {
  return (
    // Altura mínima, e não fixa: com a letra do navegador em 200% os botões descem para uma segunda linha, em vez de
    // empurrar a página para o lado.
    <div className="flex min-h-[60px] flex-wrap items-center gap-x-8 border-b border-line px-gutter py-2 short:min-h-[44px] short:py-0">
      {children}
    </div>
  );
}
