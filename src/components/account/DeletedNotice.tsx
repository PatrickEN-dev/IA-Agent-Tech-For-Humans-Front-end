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
      className="column shrink-0 py-3 font-semibold focus-visible:outline-offset-[-3px]"
    >
      {t("deleted")}
    </p>
  );
}
