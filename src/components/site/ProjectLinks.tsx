import type { ComponentProps, ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { GITHUB, TEXT_LINK } from "./links";

/** Em outra aba, para o visitante não perder a conversa ao ir ver o código. */
export function ExternalLink({
  href,
  className = TEXT_LINK,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations("entry.project");
  return (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
      <span className="sr-only"> {t("new_tab")}</span>
    </a>
  );
}

/** Um link para outra página deste site, no meio de um texto. */
export function PageLink(props: Omit<ComponentProps<typeof Link>, "className">) {
  return <Link {...props} className={TEXT_LINK} />;
}

const PAGES = {
  assistant: "/",
  how: "/how-it-works",
  desk: "/review",
} as const;

export type PageId = keyof typeof PAGES;

/**
 * As páginas do site na barra do topo, a partir de 768 px.
 *
 * No celular a barra não comporta os nomes: lá os mesmos links estão no menu do chat e no rodapé
 * das outras páginas (ver ProjectByline).
 */
export function ProjectNav({ current }: { current: PageId }) {
  const t = useTranslations("entry.project");
  const link =
    "inline-flex h-11 items-center whitespace-nowrap rounded px-1.5 text-white/85 underline-offset-4 transition-colors hover:text-white hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white aria-[current=page]:text-white aria-[current=page]:underline";
  // Na conversa, o link para ela mesma só ocuparia lugar: a marca ao lado já diz onde se está.
  const pages = (["assistant", "how", "desk"] as const).filter(
    (page) => page !== "assistant" || current !== "assistant"
  );

  return (
    <nav aria-label={t("nav")} className="hidden items-center gap-1 text-sm md:flex lg:gap-2">
      {pages.map((page) => (
        <Link
          key={page}
          href={PAGES[page]}
          aria-current={page === current ? "page" : undefined}
          className={link}
        >
          {t(page)}
        </Link>
      ))}
      <ExternalLink href={GITHUB.author} className={link}>
        {t("github")}
      </ExternalLink>
    </nav>
  );
}

/** Quem fez, onde está o código e o que mais há para ver, em duas frases. */
export function ProjectByline({ className }: { className?: string }) {
  const t = useTranslations("entry.project");
  return (
    <p className={cn("text-ink-muted", className)}>
      {t.rich("byline", {
        author: (text) => <ExternalLink href={GITHUB.author}>{text}</ExternalLink>,
        front: (text) => <ExternalLink href={GITHUB.front}>{text}</ExternalLink>,
        back: (text) => <ExternalLink href={GITHUB.back}>{text}</ExternalLink>,
        how: (text) => <PageLink href={PAGES.how}>{text}</PageLink>,
        desk: (text) => <PageLink href={PAGES.desk}>{text}</PageLink>,
      })}
    </p>
  );
}

/** A mesma frase como seção de um painel lateral. */
export function ProjectSection() {
  const t = useTranslations("entry.project");
  return (
    <section className="px-4 py-3 text-xs leading-relaxed">
      <h2 className="font-medium text-ink">{t("title")}</h2>
      <ProjectByline className="mt-1" />
    </section>
  );
}
