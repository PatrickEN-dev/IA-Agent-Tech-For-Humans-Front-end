"use client";

import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** O conteúdo já está à vista em tela larga: a janela se fecha se a tela crescer. */
  narrowOnly?: boolean;
}

/**
 * Janela modal: sobe do rodapé no celular e entra pela lateral em tela larga.
 *
 * É um <dialog> nativo. O navegador já prende o foco, fecha com Esc e devolve o foco a quem abriu;
 * quem chama só a desenha enquanto estiver aberta.
 */
export function Sheet({ title, onClose, children, narrowOnly }: SheetProps) {
  const t = useTranslations("sheet");
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  // Antes de o React tirar o elemento da página, senão o foco não volta para o botão de origem.
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const closeIfWide = useEffectEvent((isWide: boolean) => {
    if (isWide) onClose();
  });
  useEffect(() => {
    if (!narrowOnly) return;
    const wide = window.matchMedia("(min-width: 768px)");
    const check = () => closeIfWide(wide.matches);
    wide.addEventListener("change", check);
    return () => wide.removeEventListener("change", check);
  }, [narrowOnly]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={(event) => {
        // Em desenvolvimento o React monta duas vezes, e o aviso do primeiro fechamento chega com
        // a janela já reaberta.
        if (!event.currentTarget.open) onClose();
      }}
      // Selecionar um texto arrastando até fora da janela também termina em um clique no fundo, e
      // fecharia a janela com o token que só aparece uma vez.
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === event.currentTarget) {
          event.currentTarget.close();
        }
      }}
      className="m-0 mt-auto max-h-[88dvh] w-full max-w-none animate-fade-in overflow-hidden rounded-t-lg border-t border-line bg-surface p-0 text-ink backdrop:bg-black/50 md:ml-auto md:mt-0 md:h-dvh md:max-h-none md:w-[460px] md:rounded-none md:border-l md:border-t-0"
    >
      <div className="flex max-h-[88dvh] flex-col md:h-full md:max-h-none">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line py-1.5 pl-4 pr-1.5">
          <h2 id={titleId} className="text-base font-semibold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={t("close")}
            className="grid h-11 w-11 place-items-center rounded text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-ink"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {children}
        </div>
      </div>
    </dialog>
  );
}
