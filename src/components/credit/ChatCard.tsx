import type { ReactNode } from "react";

/**
 * O lugar de um card de crédito dentro da conversa.
 *
 * Ao lado do avatar e com a largura de um balão, um valor e o seu rótulo não cabem na mesma linha
 * no celular. Enquanto a conversa é estreita, o card ocupa a largura toda dela (`cqw` mede a lista
 * de mensagens, que com o painel lateral aberto é bem mais estreita que a tela). Quando ela alarga,
 * o card termina onde terminam os balões longos.
 */
export function ChatCard({ children }: { children: ReactNode }) {
  return (
    <div className="-ml-10 w-[100cqw] [@container_(min-width:36rem)]:ml-0 [@container_(min-width:36rem)]:w-[75cqw] [@container_(min-width:36rem)]:max-w-full">
      {children}
    </div>
  );
}
