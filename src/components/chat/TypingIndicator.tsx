"use client";

import { useTranslations } from "next-intl";
import { StatementEntry } from "./StatementEntry";

/** Resposta a caminho. Quem usa leitor de tela é avisado pelo Announcer, e só se demorar. */
export function TypingIndicator({ slow }: { slow: boolean }) {
  const t = useTranslations("conversation");
  return (
    <div aria-hidden="true">
      <StatementEntry from="bank">
        <p className="text-ink-2">{t("typing")}…</p>
        {slow && <p className="mt-2.5 max-w-[35em]">{t("still_waiting")}</p>}
      </StatementEntry>
    </div>
  );
}
