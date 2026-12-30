import { useEffect, useEffectEvent } from "react";

export const POLL_MS = 5000;

/**
 * Pergunta ao servidor de tempos em tempos enquanto outra parte pode agir nesta conversa.
 *
 * Só com a aba à vista: ninguém lê uma aba escondida, e cada pergunta mantém acordado um servidor
 * gratuito. Ao voltar para a aba, pergunta na hora. `check` devolve `false` quando não há mais o
 * que esperar.
 */
export function useLiveConversation(active: boolean, check: () => Promise<boolean>): void {
  const ask = useEffectEvent(check);

  useEffect(() => {
    if (!active) return;
    let busy = false;
    let over = false;

    const tick = async () => {
      if (busy || over || document.visibilityState !== "visible") return;
      busy = true;
      over = !(await ask());
      busy = false;
    };
    // Sem esperar o primeiro intervalo: quem volta da mesa do analista já encontra a resposta.
    void tick();
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      over = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [active]);
}
