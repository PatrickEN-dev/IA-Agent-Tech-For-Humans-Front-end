"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

interface TraceSheetProps {
  id: string;
  /** A mesma linha do botão que abriu, para não se perder de qual resposta se fala. */
  summary: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Folha que sobe de baixo no celular e painel à direita a partir de 1024 px.
 *
 * O <dialog> do navegador já prende o foco, fecha no Esc e devolve o foco ao botão. Abrir ao lado,
 * e não dentro da conversa, evita que o balão mude de largura e que a lista role sozinha.
 */
export function TraceSheet({ id, summary, onClose, children }: TraceSheetProps) {
  const t = useTranslations("trace");
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = `${id}-title`;

  useEffect(() => ref.current?.showModal(), []);

  return (
    <dialog
      ref={ref}
      id={id}
      aria-labelledby={titleId}
      onClose={onClose}
      // O conteúdo cobre o diálogo inteiro: um clique no próprio <dialog> foi fora dele. Precisa ter
      // começado fora também, senão selecionar o JSON e soltar o mouse além da borda fecharia tudo.
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // `detail` conta os cliques: o segundo de um clique duplo na linha cai aqui fora, e fechava o
        // painel que o primeiro tinha acabado de abrir.
        const isOutside = pressedOutside.current && event.target === event.currentTarget;
        if (isOutside && event.detail === 1) event.currentTarget.close();
      }}
      className="mx-auto mb-0 mt-auto w-full max-w-none animate-fade-in rounded-t-lg border-t border-line bg-surface text-ink backdrop:bg-black/40 md:max-w-2xl md:border-x lg:mx-0 lg:my-0 lg:ml-auto lg:h-dvh lg:max-h-none lg:w-[440px] lg:rounded-none lg:border-y-0 lg:border-r-0"
    >
      <div className="flex max-h-[85dvh] flex-col lg:h-full lg:max-h-none">
        <header className="flex items-start justify-between gap-3 border-b border-line py-2.5 pl-4 pr-2 md:pl-5">
          <div className="min-w-0 py-1">
            <h2 id={titleId} className="text-sm font-semibold">
              {t("title")}
            </h2>
            <p className="mt-0.5 text-xs tabular-nums text-ink-muted">{summary}</p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t("close")}
            className="grid h-11 w-11 shrink-0 place-items-center rounded text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 [overflow-wrap:anywhere] md:px-5">
          {children}
        </div>
      </div>
    </dialog>
  );
}
