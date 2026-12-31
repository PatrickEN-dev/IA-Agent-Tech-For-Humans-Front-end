import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Uma linha do menu ou de uma janela: 48 px, e o realce vai de uma borda à outra. Também para links.
 *
 * Com a letra em 200% os dois lados não cabem em uma linha, e o detalhe desce inteiro para a de baixo.
 */
export const SHEET_ROW =
  "flex min-h-12 w-full flex-wrap items-center justify-between gap-x-3 px-5 py-2 text-left hover:bg-quiet focus-visible:outline-offset-[-3px] aria-disabled:cursor-default aria-disabled:bg-transparent aria-disabled:text-ink-2 md:px-6";

/** O que se lê em uma linha: o nome e, em cinza à direita, o detalhe. */
export function RowText({ detail, children }: { detail?: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="min-w-0">{children}</span>{" "}
      {detail && <span className="text-sm text-ink-2">{detail}</span>}
    </>
  );
}

interface SheetRowProps extends ComponentProps<"button"> {
  detail?: ReactNode;
}

/** Enquanto espera usa `aria-disabled`: com `disabled`, o navegador tiraria o foco dela. */
export function SheetRow({ detail, className, children, ...props }: SheetRowProps) {
  return (
    <button type="button" className={cn(SHEET_ROW, className)} {...props}>
      <RowText detail={detail}>{children}</RowText>
    </button>
  );
}
