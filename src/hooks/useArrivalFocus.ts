import { useEffect } from "react";

/** A primeira página da visita já abriu. As outras chegam por um link, que levou o foco embora com ele. */
let hasOpened = false;

/**
 * Põe no começo de uma página nova o foco de quem usa o teclado ou um leitor de tela.
 *
 * Na primeira página ninguém perdeu nada, e o foco fica onde o navegador o deixou.
 */
export function useArrivalFocus(find: () => HTMLElement | null): void {
  useEffect(() => {
    const isArrival = hasOpened;
    hasOpened = true;
    if (!isArrival || document.activeElement !== document.body) return;
    const target = find();
    if (!target) return;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    // Só na chegada: depois dela, o foco é de quem está usando a página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
