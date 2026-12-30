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
 * No celular a barra não comporta os nomes: lá os mesmos links estão no menu do chat (ver
 * ProjectSection) e no rodapé das outras páginas (ver SiteFooter).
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

/** Quem fez e onde está o código. Com `withPages`, também o que mais há para ver. */
export function ProjectByline({
  withPages,
  className,
}: {
  withPages?: boolean;
  className?: string;
}) {
  const t = useTranslations("entry.project");
  return (
    <p className={cn("text-ink-muted", className)}>
      {t.rich("byline", {
        author: (text) => <ExternalLink href={GITHUB.author}>{text}</ExternalLink>,
        front: (text) => <ExternalLink href={GITHUB.front}>{text}</ExternalLink>,
        back: (text) => <ExternalLink href={GITHUB.back}>{text}</ExternalLink>,
      })}
      {withPages && " "}
      {withPages &&
        t.rich("pages", {
          how: (text) => <PageLink href={PAGES.how}>{text}</PageLink>,
          desk: (text) => <PageLink href={PAGES.desk}>{text}</PageLink>,
        })}
    </p>
  );
}

/** Os links para as outras páginas do site. A própria página fica de fora. */
export function OtherPages({ current, className }: { current: PageId; className?: string }) {
  const t = useTranslations("entry.project");
  return (["assistant", "how", "desk"] as const)
    .filter((page) => page !== current)
    .map((page) => (
      <li key={page}>
        <Link href={PAGES[page]} className={className}>
          {t(page)}
        </Link>
      </li>
    ));
}

/**
 * O projeto como seção de um painel lateral.
 *
 * No menu do celular (`embedded`) as páginas são linhas de 44 px, e não duas palavras no meio de
 * uma frase: é o único lugar em que elas aparecem durante a conversa.
 */
export function ProjectSection({ embedded }: { embedded?: boolean }) {
  const t = useTranslations("entry.project");
  return (
    <section className="px-4 py-3 text-xs leading-relaxed">
      <h2 className={cn("text-ink", embedded ? "text-sm font-semibold" : "font-medium")}>
        {t("title")}
      </h2>
      <ProjectByline withPages={!embedded} className="mt-1" />
      {embedded && (
        <ul className="-mx-2 mt-1">
          <OtherPages
            current="assistant"
            className="flex min-h-11 items-center rounded px-2 text-sm font-medium text-navy-ink transition-colors hover:bg-navy-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
          />
        </ul>
      )}
    </section>
  );
}
