import type { ReactNode } from "react";
import { SiteBar } from "@/components/site/SiteBar";
import { Wordmark } from "./Wordmark";

interface FullPageNoticeProps {
  title: string;
  text: string;
  /** Um alerta é lido na hora pelo leitor de tela. Serve à falha, e não a um endereço errado. */
  role?: "alert";
  /** A saída. */
  children: ReactNode;
}

/**
 * Uma página inteira para dizer uma coisa só: endereço que não existe, ou tela que falhou.
 *
 * A barra tem só a marca. Idioma, tema e links dependem do que pode ter acabado de falhar.
 */
export function FullPageNotice({ title, text, role, children }: FullPageNoticeProps) {
  return (
    <>
      <header>
        <SiteBar>
          <Wordmark tone="light" />
        </SiteBar>
      </header>
      <main className="px-4 py-10 md:py-20">
        <div
          className="mx-auto max-w-md rounded border border-line bg-surface p-5 md:p-6"
          role={role}
        >
          <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
          <p className="mb-5 mt-1.5 text-sm leading-relaxed text-ink-muted">{text}</p>
          {children}
        </div>
      </main>
    </>
  );
}
