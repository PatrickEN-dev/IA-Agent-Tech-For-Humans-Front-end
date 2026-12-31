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

  // Em tela larga cabe tudo em uma linha: onde se está, o que fazer, a saída e a ação. Uma frase comprida
  // quebra dentro do botão, para sobrar lugar para o texto do passo.
  const action =
    "col-span-full min-[1100px]:beside:col-span-1 min-[1100px]:beside:ml-5 min-[1100px]:beside:max-w-[19rem]";

  return (
    <section aria-label={t("guide.region")} className="column">
      <div className="[container-type:inline-size]">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-3.5 gap-y-1.5 pt-2 beside:grid-cols-[auto_1fr_auto] beside:pt-3.5 min-[1100px]:beside:grid-cols-[100px_1fr_auto_auto] min-[1100px]:beside:gap-x-0 short:py-1">
          {/* Na margem de 100 px "Fim do roteiro" em inglês não cabe em uma linha, e passava por cima do texto. */}
          <p className="whitespace-nowrap text-sm font-semibold min-[1100px]:beside:whitespace-normal min-[1100px]:beside:pr-3">
            {step ? t("guide.position", { step: index + 1, total }) : t("guide.finished")}
          </p>
          <button
            type="button"
            onClick={onLeave}
            className="min-h-11 text-right text-sm text-ink-2 underline underline-offset-[0.22em] hover:text-ink beside:col-start-3 beside:row-start-1 min-[1100px]:beside:pl-5"
          >
            {t("guide.leave")}
          </button>
          {/* Com pouca altura o botão, que já traz a frase inteira, basta. Quem ouve a tela não perde nada. */}
          <p className="col-span-full -mt-2 text-pretty beside:col-span-1 beside:col-start-2 beside:row-start-1 beside:mt-0 max-lg:short:sr-only">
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
            <div className="col-span-full flex flex-wrap gap-2 min-[1100px]:beside:col-start-2">
              <OpenTrace trace={lastTrace} className="max-sm:grow" />
              <Button variant="secondary" onClick={onAnother} className="max-sm:grow">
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
        </div>
      </div>
    </section>
  );
}
