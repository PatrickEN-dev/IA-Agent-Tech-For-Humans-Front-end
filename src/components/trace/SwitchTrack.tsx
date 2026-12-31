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
        "flex h-5 w-9 shrink-0 items-center rounded border-[1.5px] px-[1.5px]",
        on ? "justify-end border-ink bg-ink" : "border-control",
        className
      )}
    >
      <span className={cn("forced-fill h-3.5 w-[15px] rounded-[1px]", on ? "bg-page" : "bg-ink")} />
    </span>
  );
}
