import type { ComponentProps } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

interface BubbleProps extends ComponentProps<"div"> {
  from?: "bank" | "customer";
  /** O primeiro de uma sequência do mesmo lado: só ele tem os dois cantos de cima redondos. */
  first?: boolean;
  /** Um pedido, uma decisão: largura fixa, para a barra do limite ter onde ser lida. */
  card?: boolean;
}

/**
 * Um balão da conversa: cinza e à esquerda se é o banco, azul e à direita se é o cliente.
 *
 * O pai precisa ser uma coluna `flex` dentro de um contêiner medido (`container-type`), porque a largura máxima é
 * uma parte da largura da conversa, e não da tela.
 */
export function Bubble({ from = "bank", first, card, className, ...props }: BubbleProps) {
  return (
    <div
      {...props}
      className={cn(
        "flow-root min-w-0 rounded-bubble text-left [overflow-wrap:anywhere] [text-wrap:pretty] forced-colors:border",
        from === "bank"
          ? "self-start rounded-bl-tail bg-bubble text-ink"
          : "self-end rounded-br-tail bg-sent text-sent-ink",
        from === "bank" && !first && "rounded-tl-tail",
        // Com a letra em 200%, a mesma tela é estreita: o balão pode ocupar a largura toda.
        card
          ? "w-[min(27.5rem,82cqw)] px-4 pb-3 pt-3.5 [@container_(max-width:20em)]:w-full"
          : "max-w-[min(30rem,82cqw)] px-3.5 pb-2.5 pt-[0.5625rem] [@container_(max-width:20em)]:max-w-full",
        className
      )}
    />
  );
}

function Clock() {
  const t = useTranslations("conversation");
  return (
    <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" role="img" aria-label={t("sending")}>
      <circle cx="6" cy="6" r="5" />
      <path d="M6 3.2V6l1.8 1" />
    </svg>
  );
}

function Ticks() {
  const t = useTranslations("conversation");
  return (
    <svg viewBox="0 0 16 10" className="h-2.5 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={t("answered")}>
      <path d="M1 5.5 4 8.5 10 1.5M7.5 8.5 14 1.5" />
    </svg>
  );
}

interface StampProps {
  /** `null` em uma conversa retomada, quando o servidor não diz a hora. */
  time: Date | null | undefined;
  /** Só nas falas do cliente: relógio enquanto envia, dois riscos quando a resposta chegou. */
  status?: "sending" | "sent" | "failed";
  /** Em uma linha só dela, no pé de um cartão. Sem isto ela flutua no fim da última linha do texto. */
  ownLine?: boolean;
}

/** A hora de um balão. */
export function Stamp({ time, status, ownLine }: StampProps) {
  const locale = useLocale();
  if (!time && !status) return null;
  return (
    <span
      className={cn(
        "flex items-center gap-1 whitespace-nowrap text-xs tabular-nums",
        status ? "text-sent-meta" : "text-ink-2",
        ownLine ? "mt-1.5 justify-end" : "relative top-[3px] float-right ml-3 mt-2.5"
      )}
    >
      {time && <time dateTime={time.toISOString()}>{formatTime(time, locale)}</time>}
      {status === "sending" && <Clock />}
      {status === "sent" && <Ticks />}
    </span>
  );
}
