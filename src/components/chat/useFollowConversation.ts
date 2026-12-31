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
const MARGIN_PX = 12;
/** Menos que isto embaixo é margem, e não texto escondido. */
const HIDDEN_PX = 48;

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/**
 * Rola a lista quando faz sentido.
 *
 * Quem subiu para reler não é puxado de volta por uma resposta que chegou. E uma resposta maior
 * que a tela é mostrada do começo: antes a lista ia sempre ao fim, e o cliente tinha que subir
 * para ler a primeira linha. Vale também para quem volta à conversa: a decisão que o analista tomou
 * abria no rodapé do card, com o "Aprovado" fora da tela.
 */
export function useFollowConversation({
  messages,
  pending,
  slow,
  isEntering,
}: Pick<ConversationState, "messages" | "pending" | "slow"> & {
  /** O cliente já tocou em uma sugestão, e ainda não há mensagem nenhuma do servidor. */
  isEntering: boolean;
}) {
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
    // Indo para o fim, a distância ainda diminui. Parada no começo de uma resposta grande, há mais embaixo.
    setIsAway(distance > HIDDEN_PX && !atEnd.current);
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
      // Antes da primeira mensagem não há última linha para seguir: a tela abre no começo.
      if (atEnd.current && lastSeen.current !== null) scrollToEnd("auto");
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [scrollToEnd]);

  useLayoutEffect(() => {
    const list = listRef.current;
    const last = messages.at(-1);
    if (!list) return;
    if (!last) {
      if (isEntering) scrollToEnd();
      return;
    }

    // O "Digitando" que saiu, ou um card que se fechou, encolhe a lista, e o navegador puxa a rolagem
    // para cima. O aviso disso chega depois da resposta nova, e parecia o cliente subindo: aparecia
    // "Última mensagem" por cima da própria última mensagem, e a próxima já não era acompanhada.
    lastTop.current = list.scrollTop;

    const isFirstRender = lastSeen.current === null;
    const isNew = lastSeen.current !== last.id;
    lastSeen.current = last.id;

    // A própria mensagem sempre aparece; a do assistente, só para quem está acompanhando.
    if (isNew && last.role === "user") following.current = true;
    if (!following.current) return;

    // A mesma resposta de antes mudou por dentro: o pedido foi para análise, ou outra chamada começou.
    // Voltar ao começo dela tirava da tela o botão que o cliente tinha acabado de usar.
    if (!isNew && last.role === "assistant") {
      if (atEnd.current) scrollToEnd();
      return;
    }

    const said = list.querySelector<HTMLElement>(`[data-message-id="${last.id}"]`);
    // A primeira mensagem de um remetente leva junto o nome e a hora dele: no celular eles ficam em uma linha
    // acima, e parar no texto deixava essa linha cortada ao meio na borda de cima.
    const block = said?.matches("[data-group-start]") ? said.closest("[data-entry]") : said;
    const end = list.scrollHeight - list.clientHeight;
    const start = block
      ? block.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
      : end;
    // Quem volta com um pedido ainda na mesa já leu a resposta: o que falta é o convite no fim dela.
    const isWaiting =
      isFirstRender && last.role === "assistant" && last.decision?.outcome === "pending_review";
    const top = last.role === "assistant" && !isWaiting ? Math.min(end, start - MARGIN_PX) : end;
    atEnd.current = top === end;
    setIsAway(end - top > HIDDEN_PX);
    // Subir por conta própria não pode parecer o cliente subindo: vai de uma vez, e já fica anotado.
    const goesUp = top < list.scrollTop;
    if (goesUp) lastTop.current = top;
    list.scrollTo({ top, behavior: isFirstRender || goesUp ? "auto" : scrollBehavior() });
  }, [messages, pending, slow, isEntering, scrollToEnd]);

  return { listRef: listRef as RefObject<HTMLDivElement | null>, handleScroll, scrollToEnd, isAway };
}
