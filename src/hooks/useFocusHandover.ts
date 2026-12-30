import { useLayoutEffect, type RefObject } from "react";

/**
 * Entrega o foco à área em volta quando o bloco que o tinha some da tela.
 *
 * "Tentar novamente" some assim que a tentativa dá certo. Sem isto o foco cairia no <body>, e o
 * próximo Tab recomeçaria do topo da página. A limpeza de um efeito de layout roda com o elemento
 * ainda na página, que é quando dá para saber se o foco estava nele.
 */
export function useFocusHandover(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const block = ref.current;
    return () => {
      if (!block?.contains(document.activeElement)) return;
      const area = block.parentElement?.closest<HTMLElement>("section, main, dialog");
      if (!area) return;
      // Recebe o foco sem entrar no caminho do Tab.
      area.tabIndex = -1;
      area.style.outline = "none";
      area.focus({ preventScroll: true });
    };
  }, [ref]);
}
