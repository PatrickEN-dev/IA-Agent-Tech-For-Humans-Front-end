"use client";

import type { Messages } from "next-intl";
import { useLocale, useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { SceneId } from "@/lib/scenarios";
import type { SceneProgress } from "@/lib/scenes/runner";
import { cn } from "@/lib/utils";

type Note = keyof Messages["entry"]["guide"]["note"];

/** O que dizer em cada passo e, por último, no fim do roteiro. */
const NOTES: Record<SceneId, readonly Note[]> = {
  denial: ["denial_ask", "denial_why", "denial_end"],
  review: ["review_ask", "review_confirm", "review_visit", "review_end"],
  cost: ["cost_rule", "cost_tool", "cost_model", "cost_end"],
};

interface SceneGuideProps {
  progress: SceneProgress;
  /** O card de que a última frase fala está na tela. Um back-end antigo não manda o dado dele. */
  hasEvidence: boolean;
  onSend: () => void;
  onLeave: () => void;
  onAnother: () => void;
}

/** O próximo passo do roteiro, acima do campo. Mostra a frase exata que o clique vai mandar. */
export function SceneGuide({ progress, hasEvidence, onSend, onLeave, onAnother }: SceneGuideProps) {
  const t = useTranslations("entry");
  const locale = useLocale();
  const { id, index, total, step, blocked } = progress;
  const note = step || hasEvidence ? NOTES[id][index] : "end";
  const action = "h-auto min-h-11 w-full px-4 py-2 text-left sm:w-auto sm:max-w-[60%] sm:shrink-0";

  return (
    <section aria-label={t("guide.region")} className="border-b border-line bg-navy-tint px-4 py-3 md:px-6">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <p className="min-w-0 text-ink-muted">
          <span className="font-medium text-ink">
            {step ? t("guide.position", { step: index + 1, total }) : t("guide.finished")}
          </span>
          <span className="max-lg:hidden"> · {t(`scene.${id}.title`)}</span>
        </p>
        <button
          type="button"
          onClick={onLeave}
          className="-my-3 shrink-0 rounded-sm py-3 text-ink-muted underline underline-offset-4 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
        >
          {t("guide.leave")}
        </button>
      </div>

      <div className="mt-1.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <p className="text-sm leading-relaxed text-ink">{t(`guide.note.${note}`)}</p>
        {step?.kind === "message" && (
          <Button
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
          <Link href={step.path} className={cn(buttonVariants(), action)}>
            {t("guide.open_review")}
          </Link>
        )}
        {!step && (
          <Button variant="secondary" onClick={onAnother} className={action}>
            {t("guide.another")}
          </Button>
        )}
      </div>
    </section>
  );
}
