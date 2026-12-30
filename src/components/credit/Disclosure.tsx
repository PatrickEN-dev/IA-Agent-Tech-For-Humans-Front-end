import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/** Detalhe que só interessa a quem pergunta. `<details>` já traz teclado e leitura de tela. */
export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown
          size={16}
          className="shrink-0 text-ink-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}
