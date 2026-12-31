"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { useMoney } from "@/lib/country/CountryProvider";
import { cn } from "@/lib/utils";
import type { ReviewCase } from "@/types/api";
import { statusOf } from "./caseStatus";

/** O que a decisão mudou, e a volta para ver o cliente recebê-la. */
export function CaseResult({ item }: { item: ReviewCase }) {
  const t = useTranslations("review");
  const money = useMoney(item.country);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { limit_before: before, limit_after: after } = item;

  // O formulário com o botão usado acabou de sumir, e o foco com ele.
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <div>
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
        {t(statusOf(item) === "approved" ? "done.approved" : "done.rejected")}
      </h2>
      <p className="mt-1.5">
        {after === before
          ? t("done.limit_kept", { limit: money(after) })
          : t("done.limit_changed", { before: money(before), after: money(after) })}{" "}
        {t("done.told")}
      </p>
      <Link href="/" className={cn(buttonVariants(), "mt-4 w-full")}>
        {t("back")}
      </Link>
    </div>
  );
}
