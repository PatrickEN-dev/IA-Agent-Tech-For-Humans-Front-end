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
    "inline-flex h-11 items-center whitespace-nowrap underline-offset-[0.4em] hover:underline aria-[current=page]:font-bold aria-[current=page]:underline aria-[current=page]:decoration-2";
  // Na conversa, o link para ela mesma só ocuparia lugar: a marca ao lado já diz onde se está.
  const pages = (["assistant", "how", "desk"] as const).filter(
    (page) => page !== "assistant" || current !== "assistant"
  );

  return (
    <nav aria-label={t("nav")} className="hidden items-baseline gap-x-3.5 md:flex min-[900px]:gap-x-4 min-[1100px]:gap-x-6">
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
      {/* Abaixo de 900 px as quatro palavras não cabem ao lado da marca, e o mesmo link está no texto do projeto. */}
      <ExternalLink href={GITHUB.author} className={cn(link, "max-[899px]:hidden")}>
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
    <p className={cn("text-sm text-ink-2", className)}>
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
export function OtherPages({ current }: { current: PageId }) {
  const t = useTranslations("entry.project");
  return (["assistant", "how", "desk"] as const)
    .filter((page) => page !== current)
    .map((page) => (
      <li key={page}>
        <Link href={PAGES[page]} className="link">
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
    <section>
      <h2 className="font-bold">{t("title")}</h2>
      <ProjectByline withPages={!embedded} className="mt-0.5" />
      {embedded && (
        <ul className="mt-1">
          <OtherPages current="assistant" />
        </ul>
      )}
    </section>
  );
}
