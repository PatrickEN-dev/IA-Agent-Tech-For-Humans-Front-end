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
      {/* Nas outras páginas são os botões, mais altos, que descem a marca até aqui. Sozinha, ela encostava na borda
          do celular deitado. */}
      <header className="max-md:pt-1.5 short:pt-1.5">
        <SiteBar>
          <Wordmark />
        </SiteBar>
      </header>
      <main className="px-gutter py-16">
        <div role={role}>
          <h1 className="text-[2rem] font-bold leading-[1.12] tracking-[-0.024em] [word-spacing:0] md:text-6xl">
            {title}
          </h1>
          <p className="mb-[22px] mt-2.5 max-w-[34em]">{text}</p>
          {children}
        </div>
      </main>
    </>
  );
}
