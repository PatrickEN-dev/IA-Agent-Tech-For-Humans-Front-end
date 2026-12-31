"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { SessionView } from "@/lib/conversation/state";
import { cn } from "@/lib/utils";
import { chipsFor, type ChipKey } from "./chips";

/** No celular, mais que isto passa de duas linhas. */
const FEW = 4;

interface QuickRepliesProps {
  session: SessionView;
  signupEnabled: boolean;
  /** Os botões continuam na tela enquanto a resposta não chega: sumir com eles roubava o foco. */
  disabled: boolean;
  onChip: (chip: ChipKey) => void;
  /** Depois das respostas, o que o roteiro oferece. */
  children?: ReactNode;
}

/** O que o cliente pode dizer agora: balões dele que ainda não foram enviados. */
export function QuickReplies({
  session,
  signupEnabled,
  disabled,
  onChip,
  children,
}: QuickRepliesProps) {
  const t = useTranslations("chips");
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  // Cancelar não é uma resposta: fica na linha que diz em que pergunta se está (ver FlowProgress).
  const chips = chipsFor(session, signupEnabled).filter(({ key }) => key !== "cancel");
  if (chips.length === 0 && !children) return null;

  const showsAll = openedFor === session.state;
  const hasMore = chips.length > FEW + 1 && !showsAll;

  return (
    <div
      role="group"
      aria-label={t("group")}
      // Com pouca altura, uma linha só, que rola para o lado. A folga em volta é a do contorno do foco.
      className="flex flex-wrap justify-end gap-2 pb-2.5 pt-0.5 short:-mx-1 short:pt-1 short:flex-nowrap short:justify-start short:overflow-x-auto short:px-1 short:[scrollbar-width:none] short:[&>*]:shrink-0 short:[&>*]:whitespace-nowrap"
    >
      {chips.map(({ key }, index) => (
        <Button
          key={key}
          variant="reply"
          aria-disabled={disabled}
          onClick={() => {
            if (!disabled) onChip(key);
          }}
          className={cn(
            // Uma espera curta não muda a cara do botão: ele só se apaga se ela durar.
            "aria-disabled:delay-500",
            hasMore && index >= FEW && "max-md:hidden"
          )}
        >
          {t(`${key}.label`)}
        </Button>
      ))}
      {hasMore && (
        <Button variant="reply" onClick={() => setOpenedFor(session.state)} className="md:hidden">
          {t("all")}
        </Button>
      )}
      {children}
    </div>
  );
}
