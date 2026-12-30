"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";

/** O número do protocolo com um botão de copiar. O número fica selecionável se a cópia falhar. */
export function CopyProtocol({ protocol }: { protocol: string }) {
  const t = useTranslations("credit.decision");
  const [status, setStatus] = useState<"idle" | "copied" | "copy_failed">("idle");

  const copy = async () => {
    try {
      // Fora de HTTPS `navigator.clipboard` não existe, e o acesso pode ser negado.
      await navigator.clipboard.writeText(protocol);
      setStatus("copied");
    } catch {
      setStatus("copy_failed");
    }
  };

  const Icon = status === "copied" ? Check : Copy;
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
      <p>
        {t("protocol")}{" "}
        <span className="select-all font-medium tabular-nums text-ink">{protocol}</span>
      </p>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={t("copy_label", { protocol })}
        className="-ml-1 inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded px-2 font-medium text-navy-ink transition-colors hover:bg-navy-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
      >
        <Icon size={14} aria-hidden="true" />
        {t(status === "copied" ? "copied" : "copy")}
      </button>
      <span role="status" className={status === "copy_failed" ? "basis-full pb-1" : "sr-only"}>
        {status !== "idle" && t(status)}
      </span>
    </div>
  );
}
