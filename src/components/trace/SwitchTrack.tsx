import { cn } from "@/lib/utils";

interface SwitchTrackProps {
  on: boolean;
  className?: string;
}

/** O desenho de uma chave de liga e desliga. O estado quem diz é o `aria-checked` do botão. */
export function SwitchTrack({ on, className }: SwitchTrackProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-6 w-10 shrink-0 items-center rounded-full border px-[3px] transition-colors",
        on ? "justify-end border-action bg-action" : "border-control",
        className
      )}
    >
      <span className={cn("forced-fill h-4 w-4 rounded-full", on ? "bg-action-ink" : "bg-control")} />
    </span>
  );
}
