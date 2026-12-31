"use client";

import { useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { useFocusHandover } from "@/hooks/useFocusHandover";
import type { Remote } from "@/hooks/useRemote";
import { cn } from "@/lib/utils";

/** O que aparece no lugar de um dado que ainda não chegou, não existe ou falhou. */
export function RemoteNotice({
  remote,
  missing,
}: {
  remote: Remote<unknown>;
  /** Texto para quando o back-end não tem este dado. */
  missing: ReactNode;
}) {
  const t = useTranslations("how.remote");
  const failureText = useFailureText();
  const { loading, failure, reload } = remote;
  const ref = useRef<HTMLDivElement>(null);
  useFocusHandover(ref);

  return (
    <div ref={ref}>
      <p role="status" className={cn("max-w-[40em]", failure ? "font-semibold text-fail" : "text-ink-2")}>
        {loading ? t("loading") : failure ? failureText(failure) : missing}
      </p>
      {failure && (
        <Button
          variant="secondary"
          onClick={loading ? undefined : reload}
          aria-disabled={loading}
          className="mt-3"
        >
          {t("retry")}
        </Button>
      )}
    </div>
  );
}
