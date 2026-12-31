"use client";

import { useId, useState, type ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import type { TurnTrace } from "@/types/api";
import { deciderKey } from "./describe";
import { TraceDetails } from "./TraceDetails";
import { useQuantity } from "./useQuantity";

/**
 * O painel com os bastidores de uma resposta, para o botão que o abre.
 *
 * Folha que sobe de baixo no celular e painel à direita a partir de 1024 px. Abrir ao lado, e não
 * dentro da conversa, evita que a resposta mude de altura e que a lista role sozinha.
 */
export function useTraceSheet(trace: TurnTrace) {
  const t = useTranslations("trace");
  const { duration, cost } = useQuantity();
  const [open, setOpen] = useState(false);
  const id = useId();

  const { calls, cost_usd: price } = trace.llm;
  const line = t(`line.${deciderKey(trace.decided_by)}`, {
    time: duration(trace.total_ms),
    model: calls === 0 ? t("no_model") : t("model_calls", { calls }),
  });
  // Só quando houve cobrança: "sem modelo" já diz que a resposta não custou nada.
  const summary = calls > 0 && price > 0 ? `${line}, ${cost(price)}` : line;

  const trigger: ComponentProps<"button"> = {
    type: "button",
    "aria-expanded": open,
    "aria-haspopup": "dialog",
    "aria-controls": open ? id : undefined,
    onClick: () => setOpen(true),
  };

  const sheet = open && (
    <Dialog
      id={id}
      title={t("title")}
      // A mesma linha da resposta, para não se perder de qual delas se fala.
      subtitle={summary}
      onClose={() => setOpen(false)}
      // text-base: a linha que abre o painel pode estar no pé de uma decisão, que tem a letra menor.
      className="max-h-[85dvh] text-base md:mx-auto md:max-w-2xl lg:mx-0 lg:my-0 lg:ml-auto lg:h-dvh lg:max-h-none lg:w-[460px]"
      bodyClassName="px-5 pb-7 pt-2.5 md:px-8 md:pb-8 [overflow-wrap:anywhere]"
    >
      <TraceDetails trace={trace} />
    </Dialog>
  );

  return { summary, trigger, sheet };
}
