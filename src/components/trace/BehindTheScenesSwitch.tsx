"use client";

import { ListTree } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { setBehindTheScenes, useBehindTheScenes } from "./behindTheScenes";
import { SwitchTrack } from "./SwitchTrack";

/** Liga e desliga a linha abaixo das respostas. Feito para a barra azul do topo. */
export function BehindTheScenesSwitch({ className }: { className?: string }) {
  const t = useTranslations("trace");
  const on = useBehindTheScenes();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      title={t("switch_hint")}
      onClick={() => setBehindTheScenes(!on)}
      className={cn(
        // O ::after leva a área de toque a 44 px sem mexer na altura da barra.
        "relative inline-flex h-8 min-w-8 items-center justify-center gap-2 rounded border border-white/40 text-white transition-colors after:absolute after:-inset-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-white xl:px-2.5",
        on ? "max-xl:bg-white max-xl:text-brand xl:hover:bg-white/10" : "hover:bg-white/10",
        className
      )}
    >
      <ListTree size={15} className="xl:hidden" aria-hidden="true" />
      <span className="max-xl:sr-only">{t("switch")}</span>
      <SwitchTrack on={on} tone="light" className="max-xl:hidden" />
    </button>
  );
}
