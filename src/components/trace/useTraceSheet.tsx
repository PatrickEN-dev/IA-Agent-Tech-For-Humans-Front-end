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
 * dentro da conversa, evita que o balão mude de largura e que a lista role sozinha.
 */
export function useTraceSheet(trace: TurnTrace) {
  const t = useTranslations("trace");
  const { duration, cost } = useQuantity();
  const [open, setOpen] = useState(false);
  const id = useId();

  const { calls, cost_usd: price } = trace.llm;
  const summary = [
    t(`decided_by.${deciderKey(trace.decided_by)}`),
    duration(trace.total_ms),
    calls === 0 ? t("no_model") : t("model_calls", { calls }),
    // Só quando houve cobrança: "sem modelo" já diz que a resposta não custou nada.
    ...(calls > 0 && price > 0 ? [cost(price)] : []),
  ].join(" · ");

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
      className="max-h-[85dvh] md:mx-auto md:max-w-2xl md:border-x lg:mx-0 lg:my-0 lg:ml-auto lg:h-dvh lg:max-h-none lg:w-[440px] lg:rounded-none lg:border-y-0 lg:border-r-0"
      bodyClassName="px-4 py-4 [overflow-wrap:anywhere]"
    >
      <TraceDetails trace={trace} />
    </Dialog>
  );

  return { summary, trigger, sheet };
}
