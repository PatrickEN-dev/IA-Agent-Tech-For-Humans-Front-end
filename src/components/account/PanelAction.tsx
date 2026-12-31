import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Uma ação do painel. Sublinhada, como todo texto que se pode clicar no app: sem o risco, os serviços
 * pareciam uma lista para ler.
 *
 * Enquanto espera usa `aria-disabled`: com `disabled`, o navegador tiraria o foco dela.
 */
export function PanelAction({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn("link text-left text-md md:min-h-8 md:touch:min-h-11", className)}
      {...props}
    />
  );
}
