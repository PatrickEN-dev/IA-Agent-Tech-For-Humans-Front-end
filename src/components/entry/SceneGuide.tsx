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
  // Em tela larga cabe tudo em uma linha: texto, saída e ação. O painel lateral estreita a conversa
  // no tablet, então lá vale o mesmo empilhado do celular.
  const action =
    "h-auto min-h-11 px-4 py-2 max-lg:col-span-2 max-lg:mt-2.5 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:max-w-sm lg:self-center";

  return (
    <section
      aria-label={t("guide.region")}
      className={cn(
        "grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 border-b border-line bg-navy-tint px-4 py-3 md:px-6",
        step?.kind !== "confirm" && "lg:grid-cols-[1fr_auto_auto]"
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
      <p className="text-pretty text-sm leading-relaxed text-ink max-lg:col-span-2 lg:col-start-1">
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
      {!step && (
        <Button variant="secondary" data-next-step onClick={onAnother} className={action}>
          {t("guide.another")}
        </Button>
      )}
    </section>
  );
}
