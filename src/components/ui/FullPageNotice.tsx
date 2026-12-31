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
    <div className="flex min-h-[100dvh] flex-col">
      <header>
        <SiteBar>
          <Wordmark />
        </SiteBar>
      </header>
      <main className="grid flex-1 place-items-center px-gutter py-12 text-center">
        <div role={role}>
          <h1 className="text-4xl font-semibold">{title}</h1>
          <p className="mx-auto mb-6 mt-2 max-w-[30em] text-ink-2">{text}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
