"use client";

import { useEffect } from "react";
import type { Messages } from "next-intl";
import { useLocale, useTranslations } from "next-intl";
import { setBehindTheScenes } from "@/components/trace/behindTheScenes";
import { useTraceSheet } from "@/components/trace/useTraceSheet";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { SceneId } from "@/lib/scenarios";
import type { SceneProgress } from "@/lib/scenes/runner";
import { cn } from "@/lib/utils";
import type { TurnTrace } from "@/types/api";

type Note = keyof Messages["entry"]["guide"]["note"];

/** O que dizer em cada passo e, por último, no fim do roteiro. */
const NOTES: Record<SceneId, readonly Note[]> = {
  denial: ["denial_ask", "denial_why", "denial_end"],
  review: ["review_ask", "review_confirm", "review_visit", "review_end"],
  cost: ["cost_rule", "cost_tool", "cost_model", "cost_end"],
};

/** O final do roteiro do custo: o registro da última resposta, a um clique. */
function OpenTrace({ trace, className }: { trace: TurnTrace; className: string }) {
  const t = useTranslations("entry.guide");
  const { trigger, sheet } = useTraceSheet(trace);
  return (
    <>
      <Button {...trigger} data-next-step className={className}>
        {t("open_trace")}
      </Button>
      {sheet}
    </>
  );
}

interface SceneGuideProps {
  progress: SceneProgress;
  /** Os bastidores da última resposta, se o servidor os manda. */
  trace: TurnTrace | null;
  /** Há um cartão de decisão na conversa. Um back-end antigo não manda o dado dele. */
  hasDecision: boolean;
  onSend: () => void;
  onLeave: () => void;
  onAnother: () => void;
}

/** O próximo passo do roteiro, acima do campo. Mostra a frase exata que o clique vai mandar. */
export function SceneGuide({
  progress,
  trace,
  hasDecision,
  onSend,
  onLeave,
  onAnother,
}: SceneGuideProps) {
  const t = useTranslations("entry");
  const locale = useLocale();
  const { id, index, total, step, blocked } = progress;
  // A última frase fala de um card. Sem ele na tela, ela apontaria para nada.
  const hasEvidence = id === "cost" ? trace !== null : hasDecision;
  const note = step || hasEvidence ? NOTES[id][index] : "end";
  const lastTrace = !step && id === "cost" ? trace : null;

  // Este roteiro é sobre a linha de bastidores: quem a desligou antes não veria nada nele.
  useEffect(() => {
    if (id === "cost") setBehindTheScenes(true);
  }, [id]);

  // Em tela larga cabe tudo em uma linha: texto, saída e ação. O painel lateral estreita a conversa
  // no tablet, então lá vale o mesmo empilhado do celular. Dois botões também não cabem.
  const inline = step?.kind !== "confirm" && !lastTrace;
  const button = "h-auto min-h-11 px-4 py-2";
  const action = cn(
    button,
    "max-lg:col-span-2 max-lg:mt-2.5 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:max-w-sm lg:self-center"
  );

  return (
    <section
      aria-label={t("guide.region")}
      className={cn(
        "grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 border-b border-line bg-navy-tint px-4 py-3 short:py-2 md:px-6",
        inline && "lg:grid-cols-[1fr_auto_auto]"
      )}
    >
      <p className="text-xs font-medium text-ink">
        {step ? t("guide.position", { step: index + 1, total }) : t("guide.finished")}
      </p>
      <button
        type="button"
        onClick={onLeave}
        className="-my-3.5 min-h-11 rounded-sm text-xs text-ink-muted underline underline-offset-4 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy-ink lg:row-span-2 lg:my-0 lg:self-center lg:px-1"
      >
        {t("guide.leave")}
      </button>
      {/* Com pouca altura o botão, que já traz a frase inteira, basta. Quem ouve a tela não perde nada. */}
      <p className="text-pretty text-sm leading-relaxed text-ink max-lg:col-span-2 lg:col-start-1 max-lg:short:sr-only">
        {t(`guide.note.${note}`)}
      </p>

      {step?.kind === "message" && (
        <Button
          data-next-step
          aria-disabled={blocked}
          onClick={() => {
            if (!blocked) onSend();
          }}
          className={action}
        >
          {t("guide.send", { message: step.text[locale] })}
        </Button>
      )}
      {step?.kind === "visit" && (
        <Link href={step.path} data-next-step className={cn(buttonVariants(), action)}>
          {t("guide.open_review")}
        </Link>
      )}
      {lastTrace ? (
        <div className="col-span-2 mt-2.5 flex flex-wrap gap-2">
          <OpenTrace trace={lastTrace} className={cn(button, "max-sm:flex-1 max-sm:px-3")} />
          <Button
            variant="secondary"
            onClick={onAnother}
            className={cn(button, "max-sm:flex-1 max-sm:px-3")}
          >
            {t("guide.another")}
          </Button>
        </div>
      ) : (
        !step && (
          <Button variant="secondary" data-next-step onClick={onAnother} className={action}>
            {t("guide.another")}
          </Button>
        )
      )}
    </section>
  );
}
