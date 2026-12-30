"use client";

import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReviewCase } from "@/types/api";
import { statusOf } from "./caseStatus";

/** O que a decisão mudou, e a volta para ver o cliente recebê-la. */
export function CaseResult({ item }: { item: ReviewCase }) {
  const t = useTranslations("review");
  const locale = useLocale();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { limit_before: before, limit_after: after } = item;

  // O formulário com o botão usado acabou de sumir, e o foco com ele.
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div>
      <h3
        ref={headingRef}
        tabIndex={-1}
        className="text-base font-semibold text-ink focus:outline-none"
      >
        {t(statusOf(item) === "approved" ? "done.approved" : "done.rejected")}
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-ink">
        {after === before
          ? t("done.limit_kept", { limit: formatMoney(after, locale) })
          : t("done.limit_changed", {
              before: formatMoney(before, locale),
              after: formatMoney(after, locale),
            })}{" "}
        {t("done.told")}
      </p>
      <Link href="/" className={cn(buttonVariants(), "mt-4 h-11 w-full")}>
        {t("back")}
      </Link>
    </div>
  );
}
