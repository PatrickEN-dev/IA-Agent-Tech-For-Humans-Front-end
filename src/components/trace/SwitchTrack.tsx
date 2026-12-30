import { cn } from "@/lib/utils";

interface SwitchTrackProps {
  on: boolean;
  /** Clara na barra azul do topo, escura nos painéis. */
  tone: "light" | "dark";
  className?: string;
}

/** O desenho de uma chave de liga e desliga. O estado quem diz é o `aria-checked` do botão. */
export function SwitchTrack({ on, tone, className }: SwitchTrackProps) {
  const [border, fill, knob] =
    tone === "light"
      ? ["border-white/70", "bg-white", on ? "bg-brand" : "bg-white"]
      : ["border-line-control", "border-navy bg-navy", on ? "bg-white" : "bg-ink-muted"];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-4 w-7 shrink-0 items-center rounded-full border px-0.5",
        border,
        on && `justify-end ${fill}`,
        className
      )}
    >
      <span className={cn("forced-fill h-2.5 w-2.5 rounded-full", knob)} />
    </span>
  );
}
