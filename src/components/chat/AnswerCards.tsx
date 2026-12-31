"use client";

import { CreditCards, type CreditCardsContext } from "@/components/credit/CreditCards";
import { TracePanel } from "@/components/trace/TracePanel";
import { Bubble, Stamp } from "@/components/ui/Bubble";
import { plainText } from "@/lib/blocks";
import type { ProposedAction } from "@/types/api";
import type { AssistantMessage } from "@/types/chat";
import { AnswerText } from "./ChatMessage";
import { SERVICES, type ChipKey } from "./chips";
import { hasTip, InsightNote } from "./InsightNote";

export interface AnswerCardsProps {
  message: AssistantMessage;
  /** Só a última resposta aceita ação: um botão antigo falaria de um momento que já passou. */
  isLatest: boolean;
  /** Abre uma sequência do banco: o primeiro balão tem os cantos de cima redondos. */
  first: boolean;
  /** Acabou de chegar, no lugar do balão de espera. */
  animate: boolean;
  /** Um roteiro fala logo depois desta resposta, e um aviso no meio dos dois tiraria o visitante dele. */
  noted: boolean;
  disabled: boolean;
  onChip: (chip: ChipKey) => void;
  /** O que liga os cards de crédito à conversa. Sem isto, a decisão aparece só para leitura. */
  credit?: CreditCardsContext;
  /** Id da resposta com o pedido que ainda espera uma pessoa. */
  openCase?: string | null;
}

/** Uma pergunta sozinha, como "Posso confirmar?". */
const LONE_QUESTION = /^[^.!?]+\?$/;

/**
 * O que o cartão já mostra e o que só o texto diz.
 *
 * O primeiro parágrafo de uma resposta com cartão são os fatos dele: o back-end escreve sempre assim.
 */
function splitFacts(
  { content, decision }: AssistantMessage,
  action: ProposedAction | null
): [facts: string, next: string] {
  // Uma segunda entrevista não muda o score, e o motivo e a data da próxima só estão no texto.
  if (decision?.outcome === "recorded_only") return ["", content];
  const [facts, ...next] = content.split(/\n\s*\n/);
  const asked = next.at(-1);
  // A pergunta do fim é a dos botões do cartão. Depois de uma decisão, ela também repete os valores dele.
  if (action && asked && (decision ? asked.endsWith("?") : LONE_QUESTION.test(asked))) next.pop();
  // Uma redução tem consequências que o cartão não mostra. Elas vêm na linha de baixo.
  if (action?.type === "limit_decrease") next.unshift(...facts.split("\n").slice(1));
  return [facts, next.join("\n\n")];
}

/**
 * Os balões de uma resposta, na ordem da tela.
 *
 * É o único lugar que liga um dado da mensagem (proposta, decisão, bastidores) ao card que o
 * desenha. Um card novo entra aqui, sem mexer na lista de mensagens.
 */
export function AnswerCards({
  message,
  isLatest,
  first,
  animate,
  noted,
  disabled,
  onChip,
  credit,
  openCase,
}: AnswerCardsProps) {
  const { insight, locale, content, timestamp } = message;
  const service = SERVICES.find((known) => known === insight?.action);

  // Com um valor no cartão, o texto repetiria o que ele mostra. A atualização do perfil não tem valor: as
  // respostas que a pessoa precisa conferir estão no texto.
  // Uma proposta que chegou sem resposta própria fica com a última, e o texto dessa fala de outra coisa.
  const open = credit?.proposal?.action;
  const brought = message.proposedAction?.proposed != null ? message.proposedAction : null;
  const action = open && open.id === brought?.id ? open : null;
  const hasCard = message.decision !== null || action !== null;
  const [facts, next] = splitFacts(message, action ?? brought);
  // Uma pergunta no meio do pedido traz o cartão junto com a resposta dela, que vem primeiro. Quando o cartão
  // segue para a resposta seguinte, aqui fica só o que foi perguntado.
  const isAside = brought !== null && !message.decision && brought.type !== "limit_decrease" && next !== "";
  const text = hasCard || isAside ? next : content;
  const answer = text && (
    <Bubble
      lang={locale}
      first={first && (!hasCard || isAside)}
      className={
        !animate ? undefined : hasCard && !isAside ? "animate-rise [animation-delay:200ms]" : "animate-grow"
      }
    >
      <AnswerText content={text} stamp={<Stamp time={timestamp} />} />
    </Bubble>
  );

  return (
    <>
      {(!hasCard || isAside) && answer}
      {hasCard && facts && (
        // O leitor de tela ouve a frase inteira; quem vê a tela lê o cartão.
        <p lang={locale} className="sr-only">
          {plainText(facts)}
        </p>
      )}
      <CreditCards
        message={message}
        disabled={disabled}
        context={credit}
        openCase={message.id === openCase}
        first={first && hasCard && !isAside}
        animate={animate}
        foot={<TracePanel trace={message.trace} inReceipt />}
      />
      {hasCard && !isAside && answer}
      {!noted && hasTip(insight) && (
        <InsightNote
          insight={insight}
          locale={locale}
          service={isLatest ? service : undefined}
          disabled={disabled}
          onChip={onChip}
        />
      )}
      {!message.decision && <TracePanel trace={message.trace} />}
    </>
  );
}
