"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

interface CopyFieldProps {
  label: string;
  value: string;
  hint?: string;
}

/** Um texto para levar a outro programa, com o botão que o copia. */
export function CopyField({ label, value, hint }: CopyFieldProps) {
  const t = useTranslations("agent_access");
  const textRef = useRef<HTMLElement>(null);
  const [attempt, setAttempt] = useState<{ value: string; ok: boolean } | null>(null);
  const result = attempt?.value === value ? attempt : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setAttempt({ value, ok: true });
    } catch {
      // Sem permissão para a área de transferência, o texto fica selecionado para copiar à mão.
      if (textRef.current) window.getSelection()?.selectAllChildren(textRef.current);
      setAttempt({ value, ok: false });
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-medium text-ink">{label}</h4>
        <Button
          variant="secondary"
          size="sm"
          onClick={copy}
          aria-label={t("copy_of", { what: label })}
          className="max-md:h-11"
        >
          {t(result?.ok ? "copied" : "copy")}
        </Button>
      </div>
      <p role="status" className={cn("text-xs text-danger", !result || result.ok ? "sr-only" : "mt-0.5")}>
        {result && t(result.ok ? "copied" : "copy_failed")}
      </p>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{hint}</p>}
      <pre className="mt-1.5 rounded border border-line bg-surface-muted px-3 py-2 font-mono text-xs leading-relaxed text-ink">
        <code ref={textRef} className="whitespace-pre-wrap [overflow-wrap:anywhere]">
          {value}
        </code>
      </pre>
    </div>
  );
}
