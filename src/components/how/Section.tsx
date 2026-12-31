import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CODE } from "@/components/site/links";
import { ExternalLink } from "@/components/site/ProjectLinks";
import { cn } from "@/lib/utils";

/** O laboratório vem primeiro: é o que há para fazer aqui, e o resto da página explica o que ele mostra. */
export const SECTIONS = [
  "guard",
  "rules",
  "policy",
  "review",
  "evals",
  "live",
  "limits",
  "omitted",
  "code",
] as const;

export type SectionId = (typeof SECTIONS)[number];

/** A coluna do texto. Com o índice ao lado, a margem da esquerda é o vão entre os dois. */
export const PAGE_COLUMN = "px-gutter min-[1100px]:pl-16";

interface SectionProps {
  id: SectionId;
  /** O que se afirma. */
  intro?: ReactNode;
  /** O que mostra isso. */
  children?: ReactNode;
}

/** Uma parte da página: o que se afirma, o arquivo onde conferir e o que mostra isso. */
export function Section({ id, intro, children }: SectionProps) {
  const t = useTranslations("how");
  const source = id in CODE ? CODE[id as keyof typeof CODE] : null;
  const titleId = `${id}-title`;

  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={cn(PAGE_COLUMN, "-scroll-mt-6 pt-14 md:-scroll-mt-10 md:pt-20")}
    >
      <h2 id={titleId} className="text-3xl font-semibold md:text-4xl">
        {t(`${id}.title`)}
      </h2>
      {intro && <div className="mt-3 space-y-3">{intro}</div>}
      {source && (
        <ExternalLink href={source} className="link text-md">
          {t("see_code")}
          <span className="sr-only">{`: ${t(`${id}.title`)}`}</span>
        </ExternalLink>
      )}
      {children && <div className="mt-5 space-y-4">{children}</div>}
    </section>
  );
}

/** Parágrafo com largura de leitura, mesmo quando o bloco abaixo ocupa a coluna toda. */
export function Text({ children }: { children: ReactNode }) {
  return <p className="max-w-[40em]">{children}</p>;
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="marks max-w-[40em] space-y-2">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
