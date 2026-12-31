"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BrandSymbol } from "@/components/ui/BrandSymbol";
import { formatTime } from "@/lib/format";

/** O recuo do que não tem dono, para começar na mesma borda do que foi dito. O rodapé também o usa. */
export const STATEMENT_INDENT = "beside:pl-[72px] min-[1100px]:beside:pl-[100px]";

interface StatementEntryProps {
  from: "bank" | "customer";
  customerName?: string | null;
  timestamp?: Date | null;
  children: ReactNode;
}

/**
 * Uma linha da conversa, que é como um extrato: na margem, quem falou e quando; ao lado, o que foi dito.
 *
 * Todo texto começa na mesma borda. Quem falou se sabe pelo símbolo ou pelo nome, e não pelo lado da tela.
 */
export function StatementEntry({ from, customerName, timestamp, children }: StatementEntryProps) {
  const t = useTranslations("conversation");
  const locale = useLocale();
  return (
    <div
      data-entry
      className="beside:grid beside:grid-cols-[72px_minmax(0,1fr)] min-[1100px]:beside:grid-cols-[100px_minmax(0,1fr)]"
    >
      {/* Na margem de 72 px, com mais folga que isto, "Fernanda" perdia as últimas letras. */}
      <p className="relative mb-1 flex flex-wrap items-end gap-x-2 text-sm leading-normal text-ink-2 beside:mb-0 beside:block beside:pr-1 beside:pt-px min-[1100px]:beside:pr-3">
        {from === "bank" ? (
          <>
            <BrandSymbol className="h-[1.625rem] w-auto text-ink beside:-mt-px beside:mb-[5px]" />
            <span className="sr-only">{t("assistant")}</span>
          </>
        ) : (
          <span className="min-w-0 font-semibold text-pen [overflow-wrap:anywhere] beside:block">
            {customerName ?? t("you")}
          </span>
        )}
        {timestamp && (
          <time dateTime={timestamp.toISOString()} className="whitespace-nowrap tabular-nums">
            {formatTime(timestamp, locale)}
          </time>
        )}
      </p>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
