"use client";

import { useEffect, useEffectEvent, type ReactNode } from "react";
import { Dialog } from "./Dialog";

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** O conteúdo já está à vista em tela larga: a janela se fecha se a tela crescer. */
  narrowOnly?: boolean;
}

/** Janela que sobe do rodapé no celular e entra pela lateral em tela larga. */
export function Sheet({ title, onClose, children, narrowOnly }: SheetProps) {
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
    <Dialog
      title={title}
      onClose={onClose}
      className="max-h-[88dvh] md:ml-auto md:mt-0 md:h-dvh md:max-h-none md:w-[460px] md:rounded-none md:border-l md:border-t-0"
    >
      {children}
    </Dialog>
  );
}
