import { useEffect } from "react";

/** Menos que isso é a barra do navegador indo e vindo, e não um teclado. */
const KEYBOARD_PX = 120;

/**
 * No iPhone o teclado cobre a página sem encolhê-la, e o Safari a empurra para cima até o campo
 * aparecer. A barra do topo saía da tela, e o começo de uma resposta longa também.
 *
 * Aqui a altura que sobrou vai para `--visible-height`, e a conversa se ajusta a ela. Só vale com um
 * teclado de verdade: com a página ampliada pelos dedos a área visível também diminui, e encolher a
 * conversa nessa hora brigaria com quem está tentando ler.
 */
export function useVisibleHeight(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;

    const fit = () => {
      const covered = root.clientHeight - viewport.height;
      if (viewport.scale !== 1 || covered < KEYBOARD_PX) {
        root.style.removeProperty("--visible-height");
        return;
      }
      root.style.setProperty("--visible-height", `${Math.round(viewport.height)}px`);
      // Já cabe tudo acima do teclado: o empurrão do Safari só esconderia o topo.
      window.scrollTo(0, 0);
    };

    viewport.addEventListener("resize", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      root.style.removeProperty("--visible-height");
    };
  }, []);
}
