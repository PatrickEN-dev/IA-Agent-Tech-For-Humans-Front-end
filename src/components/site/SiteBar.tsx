import type { ReactNode } from "react";

/** A barra institucional do topo, igual em todas as páginas. O que entra nela é de cada uma. */
export function SiteBar({ children }: { children: ReactNode }) {
  return (
    <div className="border-b-2 border-accent bg-navy text-white">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:gap-4">
        {children}
      </div>
    </div>
  );
}
