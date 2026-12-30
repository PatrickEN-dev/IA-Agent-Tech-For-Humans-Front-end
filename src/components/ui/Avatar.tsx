import { cn } from "@/lib/utils";
import { Monogram } from "./Wordmark";

type AvatarProps = { className?: string } & (
  | { variant: "assistant" }
  | {
      variant: "user";
      /** Inicial do cliente, ou a de "você" no idioma da tela. */
      initial: string;
    }
);

export function Avatar({ className, ...props }: AvatarProps) {
  if (props.variant === "assistant") {
    return <Monogram size={28} tone="dark" className={className} />;
  }

  return (
    <span
      className={cn(
        "inline-grid h-7 w-7 shrink-0 place-items-center rounded border border-line bg-surface-muted text-xs font-semibold text-ink-muted",
        className
      )}
      aria-hidden="true"
    >
      {props.initial.toUpperCase()}
    </span>
  );
}
