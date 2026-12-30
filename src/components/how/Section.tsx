import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CODE, TEXT_LINK } from "@/components/site/links";
import { ExternalLink } from "@/components/site/ProjectLinks";

export const SECTIONS = [
  "rules",
  "guard",
  "policy",
  "review",
  "evals",
  "live",
  "limits",
  "omitted",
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
  const source = id in CODE ? CODE[id as keyof typeof CODE] : null;
  const titleId = `${id}-title`;

  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className="scroll-mt-4 border-t border-line px-4 py-8 md:px-8 md:py-10"
    >
      {/* No celular o link fica sempre embaixo: ao lado, só caberia dos títulos curtos. */}
      <div className="flex items-baseline justify-between gap-x-6 gap-y-1 max-sm:flex-col">
        <h2 id={titleId} className="text-lg font-semibold tracking-tight text-ink">
          {t(`${id}.title`)}
        </h2>
        {source && (
          <ExternalLink href={source} className={`${TEXT_LINK} -my-3 shrink-0 py-3 text-sm`}>
            {t("see_code")}
            <span className="sr-only">{`: ${t(`${id}.title`)}`}</span>
          </ExternalLink>
        )}
      </div>
      <div className="mt-3 space-y-4 text-[0.9375rem] leading-relaxed text-ink">{children}</div>
    </section>
  );
}

/** Parágrafo com largura de leitura, mesmo quando o bloco abaixo ocupa a página toda. */
export function Text({ children }: { children: ReactNode }) {
  return <p className="max-w-[68ch]">{children}</p>;
}
