import { CircleCheck, CircleX, Info, UserRoundSearch, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DecisionOutcome } from "@/types/api";

const LOOK: Record<DecisionOutcome, { icon: LucideIcon; tone: string }> = {
  approved: { icon: CircleCheck, tone: "text-success" },
  scored: { icon: CircleCheck, tone: "text-success" },
  already_covered: { icon: Info, tone: "text-navy-ink" },
  recorded_only: { icon: Info, tone: "text-navy-ink" },
  pending_review: { icon: UserRoundSearch, tone: "text-navy-ink" },
  denied: { icon: CircleX, tone: "text-danger" },
};

interface OutcomeLabelProps {
  outcome: DecisionOutcome;
  children: string;
  className?: string;
}

/** O resultado em palavras. O ícone repete a informação para quem não distingue as cores. */
export function OutcomeLabel({ outcome, children, className }: OutcomeLabelProps) {
  const { icon: Icon, tone } = LOOK[outcome];
  return (
    <p className={cn("flex items-center gap-2 text-base font-semibold text-ink", className)}>
      <Icon size={18} className={cn("shrink-0", tone)} aria-hidden="true" />
      {children}
    </p>
  );
}
