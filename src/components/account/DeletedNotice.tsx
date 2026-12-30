"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

/** A confirmação de que os dados se foram. O botão usado sumiu com eles, e o foco vem para cá. */
export function DeletedNotice() {
  const t = useTranslations("my_data");
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <p
      ref={ref}
      tabIndex={-1}
      className="shrink-0 border-b border-line bg-navy-tint px-4 py-3 text-sm text-ink focus:outline-none md:px-6"
    >
      {t("deleted")}
    </p>
  );
}
