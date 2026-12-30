"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { formatMoney } from "@/lib/format";
import { REVIEW_REQUEST } from "@/lib/scenarios";
import type { DemoPersona } from "@/types/api";

/** O valor de REVIEW_REQUEST: acima do teto desta persona, e dentro do que vai para uma pessoa. */
const REQUEST_AMOUNT = 20_000;

interface EmptyQueueProps {
  /** A persona cujo pedido cai em análise. Sem ela não há roteiro para oferecer. */
  persona: DemoPersona | null;
  /** Há um cliente identificado, que o roteiro trocaria. */
  signedIn: boolean;
  pending: boolean;
  onStart: (personaId: string, request: string) => void;
}

export function EmptyQueue({ persona, signedIn, pending, onStart }: EmptyQueueProps) {
  const t = useTranslations("review.empty");
  const locale = useLocale();

  return (
    <section className="max-w-2xl rounded border border-line bg-surface px-4 py-5 md:px-6">
      <h2 className="text-base font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-muted">{t("text")}</p>
      {persona && (
        <>
          <h3 className="mt-5 text-sm font-semibold text-ink">{t("how")}</h3>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-ink marker:text-ink-muted">
            <li>
              {t("step_ask", {
                name: persona.primeiro_nome,
                amount: formatMoney(REQUEST_AMOUNT, locale),
              })}
            </li>
            <li>{t("step_confirm")}</li>
            <li>{t("step_decide")}</li>
          </ol>
          <Button
            disabled={pending}
            onClick={() => onStart(persona.id, REVIEW_REQUEST[locale])}
            className="mt-5 h-auto min-h-11 py-2 max-sm:w-full"
          >
            {t("start", { name: persona.primeiro_nome })}
          </Button>
          {signedIn && <p className="mt-2 text-xs text-ink-muted">{t("start_note")}</p>}
        </>
      )}
    </section>
  );
}
