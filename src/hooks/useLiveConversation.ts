import { useEffect, useEffectEvent } from "react";

export const POLL_MS = 5000;

/**
 * Pergunta ao servidor de tempos em tempos enquanto outra parte pode agir nesta conversa.
 *
 * `sessionId` é a sessão a acompanhar, ou `null` quando ninguém mais pode agir. Só pergunta com a
 * aba à vista: ninguém lê uma aba escondida, e cada pergunta mantém acordado um servidor gratuito.
 * Ao voltar para a aba, pergunta na hora. `check` devolve `false` se a sessão acabou no servidor, e
 * aí só uma sessão nova recomeça as perguntas.
 */
export function useLiveConversation(
  sessionId: string | null,
  check: () => Promise<boolean>
): void {
  const ask = useEffectEvent(check);

  useEffect(() => {
    if (!sessionId) return;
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
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [sessionId]);
}
