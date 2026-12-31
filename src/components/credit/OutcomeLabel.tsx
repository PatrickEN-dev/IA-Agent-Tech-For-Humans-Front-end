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
  /** O tamanho da letra, quando não é o do texto. O desenho acompanha. */
  className?: string;
}

/** O resultado em palavras. O desenho e a cor repetem a informação, e não a carregam. */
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
    <Tag
      id={id}
      className={cn(
        "flex items-center gap-x-[0.35em] font-semibold",
        !closed && outcome === "denied" && "text-fail",
        !closed && outcome === "approved" && "text-yes",
        className
      )}
    >
      <Icon className="h-[1.125em] w-[1.125em]" />
      <span className="min-w-0 text-balance">{children}</span>
    </Tag>
  );
}
