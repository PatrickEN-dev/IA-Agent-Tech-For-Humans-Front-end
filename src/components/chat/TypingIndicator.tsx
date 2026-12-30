"use client";

import { useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/Avatar";

/** Resposta a caminho. Quem usa leitor de tela é avisado pelo Announcer, e só se demorar. */
export function TypingIndicator({ slow }: { slow: boolean }) {
  const t = useTranslations("conversation");
  return (
    <div className="flex gap-3" aria-hidden="true">
      <div className="shrink-0 pt-5">
        <Avatar variant="assistant" />
      </div>
      <div className="flex flex-col items-start gap-1.5">
        <span className="text-xs font-medium text-ink">{t("assistant")}</span>
        <div className="inline-flex min-h-10 items-center rounded border border-line bg-surface px-4 text-sm text-ink-muted">
          {t("typing")}
          <span className="animate-pulse">…</span>
        </div>
        {slow && <p className="max-w-sm text-xs text-ink-muted">{t("still_waiting")}</p>}
      </div>
    </div>
  );
}
