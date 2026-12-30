"use client";

import { ListTree } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { setBehindTheScenes, useBehindTheScenes } from "./behindTheScenes";

/** Liga e desliga a linha abaixo das respostas. Feito para a barra azul do topo. */
export function BehindTheScenesSwitch() {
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
        on ? "max-xl:bg-white max-xl:text-brand xl:hover:bg-white/10" : "hover:bg-white/10"
      )}
    >
      <ListTree size={15} className="xl:hidden" aria-hidden="true" />
      <span className="max-xl:sr-only">{t("switch")}</span>
      <span
        aria-hidden="true"
        className={cn(
          "hidden h-4 w-7 items-center rounded-full border border-white/70 px-0.5 xl:flex",
          on && "justify-end bg-white"
        )}
      >
        <span className={cn("h-2.5 w-2.5 rounded-full", on ? "bg-brand" : "bg-white")} />
      </span>
    </button>
  );
}
