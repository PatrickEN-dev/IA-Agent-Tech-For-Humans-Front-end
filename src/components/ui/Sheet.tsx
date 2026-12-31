"use client";

import type { ReactNode } from "react";
import { Dialog } from "./Dialog";

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Janela que sobe do rodapé no celular. Em tela larga entra pela direita, encostada na borda da janela da conversa
 * (ver ChatContainer): as medidas são as dela.
 */
export function Sheet({ title, onClose, children }: SheetProps) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      className="max-h-[86dvh] md:mb-0 md:ml-auto md:mr-[max(0.875rem,calc((100vw-47.5rem)/2))] md:mt-5 md:h-[calc(100dvh-4.125rem)] md:max-h-none md:w-[26rem] md:animate-sheet-side md:rounded-l-none md:rounded-r-window md:short:mt-0 md:short:h-dvh"
    >
      {children}
    </Dialog>
  );
}
