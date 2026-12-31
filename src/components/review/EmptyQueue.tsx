"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useCountry, useMoney } from "@/lib/country/CountryProvider";
import { REVIEW_REQUEST } from "@/lib/scenarios";
import type { DemoPersona } from "@/types/api";

interface EmptyQueueProps {
  /** A persona cujo pedido cai em análise. Sem ela não há roteiro para oferecer. */
  persona: DemoPersona | null;
  /** Há um cliente identificado, que o roteiro trocaria. */
  signedIn: boolean;
  pending: boolean;
  onStart: (personaId: string, request: string) => void;
}

/** Nada a decidir: o que é a fila, e como pôr um pedido nela. */
export function EmptyQueue({ persona, signedIn, pending, onStart }: EmptyQueueProps) {
  const t = useTranslations("review.empty");
  const locale = useLocale();
  const current = useCountry();
  const money = useMoney(persona?.country);
  const request = REVIEW_REQUEST[persona?.country ?? current];

  return (
    <div className="paper p-5 md:p-6">
      <h2 className="text-xl font-semibold">{t("title")}</h2>
      <p className="mt-1">{t("text")}</p>
      {persona && (
        <section aria-label={t("how")}>
          <ol className="mt-4 space-y-1.5 [counter-reset:step]">
            {[
              t("step_ask", { name: persona.primeiro_nome, amount: money(request.amount) }),
              t("step_confirm"),
              t("step_decide"),
            ].map((step) => (
              // O número fica na linha da margem, e o marcador do navegador ficaria para dentro dela.
              <li
                key={step}
                className="grid grid-cols-[1.5rem_minmax(0,1fr)] [counter-increment:step] before:font-semibold before:content-[counter(step)]"
              >
                {step}
              </li>
            ))}
          </ol>
          <Button
            disabled={pending}
            onClick={() => onStart(persona.id, request.text[locale])}
            className="mt-5"
          >
            {t("start", { name: persona.primeiro_nome })}
          </Button>
          {signedIn && <p className="mt-2 text-sm text-ink-2">{t("start_note")}</p>}
        </section>
      )}
    </div>
  );
}
