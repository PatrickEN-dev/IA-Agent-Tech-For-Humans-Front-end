"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import type { PlacedNote } from "@/components/entry/useScreenLines";
import { plainText } from "@/lib/blocks";
import type { AssistantMessage } from "@/types/chat";
import { hasTip } from "./InsightNote";

interface AnnouncerProps {
  /** As respostas desde a última fala do cliente. */
  answers: AssistantMessage[];
  /** O que um roteiro diz depois de cada uma. */
  notes: PlacedNote[];
  connecting: boolean;
  slow: boolean;
}

/**
 * O que o leitor de tela diz sozinho: as respostas novas, e o aviso de demora.
 *
 * Uma região viva só lê o que entra nela. Com todas as respostas desde a última fala, a decisão do
 * analista e o que vier junto na mesma consulta são lidos, e o que já foi lido não se repete.
 *
 * O histórico em si não é região viva. Se fosse, cada turno leria também a mensagem que o
 * próprio cliente acabou de escrever e o "Digitando", e retomar uma conversa leria tudo de novo.
 * Este bloco existe na página desde o início, vazio: uma região criada já com texto costuma não
 * ser anunciada, e a primeira pergunta do assistente se perdia.
 */
export function Announcer({ answers, notes, connecting, slow }: AnnouncerProps) {
  const t = useTranslations("conversation");
  return (
    <div className="sr-only" aria-live="polite" data-testid="announcer">
      {slow && <p>{t(connecting ? "waking_up" : "still_waiting")}</p>}
      {answers.map(({ id, locale, content, insight }) => {
        const said = notes.filter(({ after }) => after === id);
        return (
          <Fragment key={id}>
            <p lang={locale}>{plainText(content)}</p>
            {said.map(({ key, text, locale: spokenIn }) => (
              <p key={key} lang={spokenIn}>
                {text}
              </p>
            ))}
            {said.length === 0 && hasTip(insight) && <p lang={locale}>{insight.message}</p>}
          </Fragment>
        );
      })}
    </div>
  );
}
