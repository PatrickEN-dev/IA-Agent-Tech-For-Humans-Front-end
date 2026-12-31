"use client";

import { useArrivalFocus } from "@/hooks/useArrivalFocus";

/** Nas páginas fora da conversa, o foco de quem chega vai para o ponto do link ou para o conteúdo. */
export function ArrivalFocus() {
  useArrivalFocus(
    () =>
      document.getElementById(window.location.hash.slice(1)) ?? document.querySelector("main")
  );
  return null;
}
