import type { ReactNode } from "react";

/** O lado direito da barra: links e botões. */
export const BAR_TOOLS =
  "ml-auto flex min-w-0 flex-wrap items-baseline justify-end gap-x-1 text-md md:gap-x-3.5 min-[900px]:gap-x-4 min-[1100px]:gap-x-6";

/** Um botão de ícone na ponta da barra: o desenho, e não a área de toque, alinha com a margem da página. */
export const BAR_EDGE = "-mr-[11px]";

/**
 * A barra do topo, igual em todas as páginas e da cor delas. O que entra nela é de cada uma.
 *
 * `items-baseline`: o nome do banco, os links e os botões se apoiam na mesma linha, como em um texto.
 */
export function SiteBar({ children }: { children: ReactNode }) {
  return (
    // O tamanho da barra em relação à letra é o que diz se tudo cabe em uma linha (ver `cramped`).
    <div className="bg-page text-ink [container-type:inline-size]">
      {/* Altura mínima, e não fixa: com a letra do navegador em 200% os botões descem para uma segunda
          linha, em vez de empurrar a página para o lado. */}
      <div className="flex min-h-[58px] flex-wrap items-baseline gap-x-1 px-gutter pt-3 md:min-h-[72px] md:gap-x-4 md:pt-[15px] short:min-h-[44px] short:pt-0 md:short:min-h-[44px] md:short:pt-0">
        {children}
      </div>
    </div>
  );
}
