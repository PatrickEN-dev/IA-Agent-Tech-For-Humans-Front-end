import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CODE } from "./links";

export const TEXT_LINK =
  "rounded font-medium text-navy-ink underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink";

export const SECTIONS = [
  "rules",
  "guard",
  "policy",
  "review",
  "evals",
  "live",
  "limits",
  "code",
] as const;

export type SectionId = (typeof SECTIONS)[number];

interface SectionProps {
  id: SectionId;
  children: ReactNode;
}

/** Um bloco da página: título, o arquivo onde conferir e o conteúdo. */
export function Section({ id, children }: SectionProps) {
  const t = useTranslations("how");
  const source = id === "limits" || id === "code" ? null : CODE[id];
  const titleId = `${id}-title`;

  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className="scroll-mt-4 border-t border-line px-4 py-8 md:px-8 md:py-10"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id={titleId} className="text-lg font-semibold tracking-tight text-ink">
          {t(`${id}.title`)}
        </h2>
        {source && (
          <a href={source} className={`${TEXT_LINK} -my-3 py-3 text-sm`}>
            {t("see_code")}
            <span className="sr-only">{`: ${t(`${id}.title`)}`}</span>
          </a>
        )}
      </div>
      <div className="mt-3 space-y-4 text-[15px] leading-relaxed text-ink">{children}</div>
    </section>
  );
}

/** Parágrafo com largura de leitura, mesmo quando o bloco abaixo ocupa a página toda. */
export function Text({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <p className={`max-w-[68ch] ${muted ? "text-sm text-ink-muted" : ""}`}>{children}</p>;
}
