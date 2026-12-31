import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const FOLD =
  "inline-flex min-h-11 items-center gap-1.5 text-left text-md underline-offset-[0.2em] hover:underline";

/** Palavras que abrem um detalhe. O sinal ao lado diz que há mais, e aponta para cima com ele aberto. */
export function FoldButton({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button type="button" {...props} className={cn("group", FOLD, className)}>
      {/* O sinal vai no fim do texto, preso à última palavra: ao lado, com a frase em duas linhas, ele ficava
          longe dela, no meio da folha. */}
      <span className="min-w-0 text-balance">
        {/* O espaço que não quebra vem do CSS, para não entrar no nome do botão. */}
        <span className="after:content-['\00a0']">{children}</span>
        <ChevronDown
          size={16}
          className="ml-0.5 inline align-[-0.18em] group-aria-expanded:rotate-180"
          aria-hidden="true"
        />
      </span>
    </button>
  );
}

/** Detalhe que só interessa a quem pergunta. `<details>` já traz teclado e leitura de tela. */
export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className={cn(FOLD, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
        {summary}
        <ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pb-1 pt-1">{children}</div>
    </details>
  );
}
