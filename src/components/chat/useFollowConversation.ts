import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { ConversationState } from "@/lib/conversation/state";

/** Perto o bastante do fim para dizer que o cliente está acompanhando a conversa. */
const NEAR_BOTTOM_PX = 160;
const MARGIN_PX = 16;

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/**
 * Rola a lista quando faz sentido.
 *
 * Quem subiu para reler não é puxado de volta por uma resposta que chegou. E uma resposta maior
 * que a tela é mostrada do começo: antes a lista ia sempre ao fim, e o cliente tinha que subir
 * para ler a primeira linha.
 */
export function useFollowConversation({
  messages,
  pending,
  slow,
}: Pick<ConversationState, "messages" | "pending" | "slow">) {
  const listRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  /** A última linha está à vista, e precisa continuar se a lista encolher. */
  const atEnd = useRef(true);
  const lastSeen = useRef<string | null>(null);
  const lastTop = useRef(0);
  const [isAway, setIsAway] = useState(false);

  const handleScroll = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const distance = list.scrollHeight - list.scrollTop - list.clientHeight;
    // Só subir conta como sair do fim. A rolagem suave até uma mensagem nova também passa por
    // posições distantes do fim, mas descendo, e não é o cliente indo embora.
    if (distance <= NEAR_BOTTOM_PX) following.current = true;
    else if (list.scrollTop < lastTop.current) following.current = false;
    if (distance <= 1) atEnd.current = true;
    else if (list.scrollTop < lastTop.current) atEnd.current = false;
    lastTop.current = list.scrollTop;
    setIsAway(!following.current);
  }, []);

  const scrollToEnd = useCallback((behavior: ScrollBehavior = scrollBehavior()) => {
    const list = listRef.current;
    atEnd.current = true;
    list?.scrollTo({ top: list.scrollHeight, behavior });
  }, []);

  // A área abaixo cresce depois da pergunta: os botões de entrada chegam em outra chamada, e o
  // teclado do celular sobe. Sem isto, no celular, "Qual é o seu CPF?" ficava escondido.
  useEffect(() => {
    const list = listRef.current!;
    const observer = new ResizeObserver(() => {
      if (atEnd.current) scrollToEnd("auto");
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [scrollToEnd]);

  useLayoutEffect(() => {
    const list = listRef.current;
    const last = messages.at(-1);
    if (!list || !last) return;

    const isFirstRender = lastSeen.current === null;
    const isNew = lastSeen.current !== last.id;
    lastSeen.current = last.id;

    if (isFirstRender) {
      scrollToEnd("auto");
      return;
    }
    // A própria mensagem sempre aparece; a do assistente, só para quem está acompanhando.
    if (isNew && last.role === "user") following.current = true;
    if (!following.current) return;

    const bubble = list.querySelector<HTMLElement>(`[data-message-id="${last.id}"]`);
    const end = list.scrollHeight - list.clientHeight;
    const start = bubble
      ? bubble.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
      : end;
    const top = last.role === "assistant" ? Math.min(end, start - MARGIN_PX) : end;
    atEnd.current = top === end;
    list.scrollTo({ top, behavior: scrollBehavior() });
  }, [messages, pending, slow, scrollToEnd]);

  return { listRef: listRef as RefObject<HTMLDivElement | null>, handleScroll, scrollToEnd, isAway };
}
