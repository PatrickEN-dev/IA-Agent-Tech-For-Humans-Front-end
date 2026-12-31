"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * O botão que está sendo usado agora, só enquanto dura o clique.
 *
 * No Safari um clique não dá foco ao botão. A janela, ao fechar, devolvia o foco ao começo da página, e
 * o leitor de tela se perdia; ou ao campo da conversa, e o teclado do iPhone subia sozinho.
 */
let pressed: HTMLElement | null = null;
if (typeof document !== "undefined") {
  const remember = (event: MouseEvent) => {
    pressed = (event.target as Element).closest<HTMLElement>("button, a[href]");
    setTimeout(() => (pressed = null));
  };
  document.addEventListener("click", remember, true);
}

export interface DialogProps {
  id?: string;
  title: string;
  /** Uma linha abaixo do título, que o leitor de tela lê junto com ele. */
  subtitle?: ReactNode;
  onClose: () => void;
  /** Onde a janela fica em cada largura, e de que tamanho. */
  className: string;
  bodyClassName?: string;
  children: ReactNode;
}

/**
 * Janela modal, a base de todas as folhas e painéis.
 *
 * É um <dialog> nativo. O navegador já prende o foco, fecha com Esc e devolve o foco a quem abriu;
 * quem chama só a desenha enquanto estiver aberta.
 */
export function Dialog({
  id,
  title,
  subtitle,
  onClose,
  className,
  bodyClassName,
  children,
}: DialogProps) {
  const t = useTranslations("sheet");
  const headingId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  // Antes de o React tirar o elemento da página, senão o foco não volta para o botão de origem.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    // O navegador devolve o foco a quem o tinha nesta hora: precisa ser quem abriu a janela.
    pressed?.focus({ preventScroll: true });
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      id={id}
      aria-labelledby={headingId}
      aria-describedby={subtitle ? `${headingId}-more` : undefined}
      onClose={(event) => {
        // Em desenvolvimento o React monta duas vezes, e o aviso do primeiro fechamento chega com
        // a janela já reaberta.
        if (!event.currentTarget.open) onClose();
      }}
      // O conteúdo cobre a janela inteira: um clique no próprio <dialog> foi fora dela. Precisa ter
      // começado fora também, senão soltar ali o mouse que selecionava um texto, ou que arrastava
      // uma régua, fecharia tudo.
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // `detail` conta os cliques: o segundo de um clique duplo no botão que abre cai aqui fora, e
        // fecharia a janela que o primeiro tinha acabado de abrir.
        const isOutside = pressedOutside.current && event.target === event.currentTarget;
        if (isOutside && event.detail <= 1) event.currentTarget.close();
      }}
      className={cn(
        // panel: a janela pode ter sido aberta de dentro de uma folha, e herdaria as tintas dela.
        "panel m-0 mt-auto w-full max-w-none animate-fade-in flex-col overflow-hidden border-0 p-0 backdrop:bg-[rgb(10_12_11/0.5)] open:flex forced-colors:border-2",
        className
      )}
    >
      <header className="flex shrink-0 items-start justify-between gap-3 pb-3 pl-5 pr-2 pt-2 md:pl-8 md:pr-3.5 md:pt-3">
        <div className="min-w-0 pt-2">
          <h2 id={headingId} className="text-2xl font-bold [word-spacing:0]">
            {title}
          </h2>
          {subtitle && (
            <p
              id={`${headingId}-more`}
              className="text-sm tabular-nums text-ink-2"
            >
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label={t("close")}
          className="grid h-11 w-11 shrink-0 place-items-center rounded hover:bg-quiet focus-visible:outline-offset-[-3px]"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      <div
        className={cn(
          "relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]",
          bodyClassName
        )}
      >
        {children}
      </div>
    </dialog>
  );
}
