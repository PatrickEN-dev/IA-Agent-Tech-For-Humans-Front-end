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
        <h3 className="font-semibold">{label}</h3>
        <Button variant="secondary" onClick={copy} aria-label={t("copy_of", { what: label })}>
          {t(result?.ok ? "copied" : "copy")}
        </Button>
      </div>
      <p
        role="status"
        className={cn("font-semibold text-fail", !result || result.ok ? "sr-only" : "mt-1")}
      >
        {result && t(result.ok ? "copied" : "copy_failed")}
      </p>
      {hint && <p className="mt-1 text-sm text-ink-2">{hint}</p>}
      <pre className="mt-2 rounded-lg bg-quiet px-4 py-3 font-sans text-sm forced-colors:border">
        <code ref={textRef} className="whitespace-pre-wrap font-sans [overflow-wrap:anywhere]">
          {value}
        </code>
      </pre>
    </div>
  );
}
