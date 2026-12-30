import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Uma linha clicável do painel, igual às dos serviços.
 *
 * Enquanto espera usa `aria-disabled`: com `disabled`, o navegador tiraria o foco dela.
 */
export function PanelAction({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "w-full rounded px-2 py-1.5 text-left text-sm text-ink transition-colors hover:bg-navy-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink max-md:min-h-11 aria-disabled:cursor-default aria-disabled:text-ink-muted aria-disabled:hover:bg-transparent",
        className
      )}
      {...props}
    />
  );
}
