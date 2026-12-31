import type { ComponentType } from "react";
import {
  ApprovedIcon,
  ClosedIcon,
  DeniedIcon,
  DoneIcon,
  HumanReviewIcon,
} from "@/components/ui/OutcomeIcons";
import { cn } from "@/lib/utils";
import type { DecisionOutcome } from "@/types/api";

const ICON: Record<DecisionOutcome, ComponentType<{ className?: string }>> = {
  approved: ApprovedIcon,
  already_covered: DoneIcon,
  pending_review: HumanReviewIcon,
  denied: DeniedIcon,
  scored: DoneIcon,
  recorded_only: DoneIcon,
};

interface OutcomeLabelProps {
  as?: "h2" | "p";
  id?: string;
  outcome: DecisionOutcome;
  /** Um pedido que o cliente encerrou chega como "denied", mas ninguém o recusou. */
  closed?: boolean;
  children: string;
  /** O tamanho da letra. O desenho acompanha. */
  className: string;
}

/** O resultado em palavras. O desenho repete a informação, e não a carrega. */
export function OutcomeLabel({
  as: Tag = "p",
  id,
  outcome,
  closed = false,
  children,
  className,
}: OutcomeLabelProps) {
  const Icon = closed ? ClosedIcon : ICON[outcome];
  return (
    <Tag id={id} className={cn("flex flex-wrap items-center gap-x-[0.3em] font-bold", className)}>
      <Icon className={cn("h-[0.9em] w-[0.9em]", closed && "text-ink-2")} />
      {/* A base é a palavra mais longa: só quando nem ela cabe ao lado o texto desce para baixo do desenho. */}
      <span className="min-w-0 flex-1 basis-[min-content] text-balance">{children}</span>
    </Tag>
  );
}
