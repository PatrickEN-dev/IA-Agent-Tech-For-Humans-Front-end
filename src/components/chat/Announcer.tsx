"use client";

import { useTranslations } from "next-intl";
import { plainText } from "@/lib/blocks";
import type { AssistantMessage } from "@/types/chat";

interface AnnouncerProps {
  /** As respostas desde a última fala do cliente. */
  answers: AssistantMessage[];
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
export function Announcer({ answers, connecting, slow }: AnnouncerProps) {
  const t = useTranslations("conversation");
  return (
    <div className="sr-only" aria-live="polite" data-testid="announcer">
      {slow && <p>{t(connecting ? "waking_up" : "still_waiting")}</p>}
      {answers.map(({ id, locale, content }) => (
        <p key={id} lang={locale}>
          {plainText(content)}
        </p>
      ))}
    </div>
  );
}
