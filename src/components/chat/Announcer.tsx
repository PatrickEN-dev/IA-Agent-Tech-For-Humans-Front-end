"use client";

import { useTranslations } from "next-intl";
import { plainText } from "@/lib/blocks";
import type { AssistantMessage } from "@/types/chat";

interface AnnouncerProps {
  answer: AssistantMessage | null;
  connecting: boolean;
  slow: boolean;
}

/**
 * O que o leitor de tela diz sozinho: a resposta nova, e o aviso de demora.
 *
 * O histórico em si não é região viva. Se fosse, cada turno leria também a mensagem que o
 * próprio cliente acabou de escrever e o "Digitando", e retomar uma conversa leria tudo de novo.
 * Este bloco existe na página desde o início, vazio: uma região criada já com texto costuma não
 * ser anunciada, e a primeira pergunta do assistente se perdia.
 */
export function Announcer({ answer, connecting, slow }: AnnouncerProps) {
  const t = useTranslations("conversation");
  return (
    <div className="sr-only" aria-live="polite" data-testid="announcer">
      {slow && <p>{t(connecting ? "waking_up" : "still_waiting")}</p>}
      {answer && (
        <p key={answer.id} lang={answer.locale}>
          {plainText(answer.content)}
        </p>
      )}
    </div>
  );
}
