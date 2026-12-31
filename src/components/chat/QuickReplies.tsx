"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { DemoOptions, SessionView } from "@/lib/conversation/state";
import { cn } from "@/lib/utils";
import { chipsFor, type ChipKey } from "./chips";

interface QuickRepliesProps {
  session: SessionView;
  demo: DemoOptions;
  /** Os botões continuam na tela enquanto a resposta não chega: sumir com eles roubava o foco. */
  disabled: boolean;
  onChip: (chip: ChipKey) => void;
  onSelectPersona: (personaId: string) => void;
}

interface ReplyProps {
  children: ReactNode;
  /** Uma saída, e não uma resposta: fica à vista, sem o contorno de botão. */
  subtle?: boolean;
  disabled: boolean;
  onClick: () => void;
}

function Reply({ children, subtle, disabled, onClick }: ReplyProps) {
  const props = {
    "aria-disabled": disabled,
    onClick: () => {
      if (!disabled) onClick();
    },
    children,
  };
  // Com pouca altura as respostas ficam em uma linha que rola, e nenhuma pode encolher.
  return subtle ? (
    // A margem negativa põe a palavra, e não a folga dela, na borda esquerda de todo o resto.
    <button
      type="button"
      {...props}
      className="link px-1.5 first:-ml-1.5 short:shrink-0 short:whitespace-nowrap"
    />
  ) : (
    <Button
      {...props}
      variant="secondary"
      // Com a margem normal do botão, o quarto serviço caía sozinho em outra linha por poucos pixels.
      className="px-3.5 aria-disabled:animate-hold-look max-md:px-2.5 short:shrink-0 short:whitespace-nowrap"
    />
  );
}

export function QuickReplies({
  session,
  demo,
  disabled,
  onChip,
  onSelectPersona,
}: QuickRepliesProps) {
  const t = useTranslations("chips");
  const chips = chipsFor(session, demo.signupEnabled);
  const atTheDoor = session.state === "welcome" || session.state === "collecting_cpf";
  const personas = atTheDoor ? demo.personas : [];

  if (chips.length === 0 && personas.length === 0) return null;

  return (
    // Em tela larga as entradas estão no painel lateral; no celular, esta é a única porta.
    <div
      className={cn(
        personas.length > 0
          ? "grid w-full grid-cols-2 gap-2"
          : // Com pouca altura, uma linha só, que rola para o lado: três linhas de botões deixavam à
            // vista uma frase da conversa. A folga em volta é a do contorno do foco, que seria cortado.
            "flex flex-wrap items-center gap-2 short:-m-1.5 short:max-w-[calc(100%+0.75rem)] short:flex-nowrap short:overflow-x-auto short:p-1.5 short:[scrollbar-width:none]",
        // Uma ou duas respostas ficam na linha do campo. Mais que isso vai para cima dele.
        chips.length > 2 && "w-full short:w-auto",
        atTheDoor && "md:hidden"
      )}
      role="group"
      aria-label={t("group")}
    >
      {personas.map((persona) => (
        <Reply key={persona.id} disabled={disabled} onClick={() => onSelectPersona(persona.id)}>
          {t.rich("sign_in_as", {
            name: persona.primeiro_nome,
            score: persona.score,
            hidden: (prefix) => <span className="sr-only">{prefix}</span>,
          })}
        </Reply>
      ))}
      {chips.map(({ key, subtle }) => (
        <Reply key={key} subtle={subtle} disabled={disabled} onClick={() => onChip(key)}>
          {t(`${key}.label`)}
        </Reply>
      ))}
    </div>
  );
}
