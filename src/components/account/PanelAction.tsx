import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Uma linha clicável do painel. Azul e com peso, como todo texto que se pode clicar no app: na cor
 * do texto comum, os serviços pareciam uma lista para ler.
 *
 * Enquanto espera usa `aria-disabled`: com `disabled`, o navegador tiraria o foco dela.
 */
export function PanelAction({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "w-full rounded px-2 py-1.5 text-left text-sm font-medium text-navy-ink transition-colors hover:bg-navy-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink max-md:min-h-11 disabled:cursor-default disabled:font-normal disabled:text-ink-muted disabled:hover:bg-transparent aria-disabled:cursor-default aria-disabled:text-ink-muted aria-disabled:hover:bg-transparent",
        className
      )}
      {...props}
    />
  );
}
