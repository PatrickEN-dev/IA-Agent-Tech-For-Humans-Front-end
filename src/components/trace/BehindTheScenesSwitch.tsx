"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { setBehindTheScenes, useBehindTheScenes } from "./behindTheScenes";
import { SwitchTrack } from "./SwitchTrack";

/** Liga e desliga a linha abaixo das respostas. Feito para a barra do topo. */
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
      className={cn("inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2", className)}
    >
      {/* Em uma barra estreita o nome não cabe ao lado do resto, e fica só a chave. A largura é a da barra,
          contada em letras: com elas em 200% ele também não cabe. */}
      <span className="[@container_(max-width:56.2em)]:sr-only">{t("switch")}</span>
      <SwitchTrack on={on} />
    </button>
  );
}
