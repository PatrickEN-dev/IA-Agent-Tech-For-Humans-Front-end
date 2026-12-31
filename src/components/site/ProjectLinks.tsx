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

/** As páginas fora da conversa. */
const PAGES = {
  how: "/how-it-works",
  desk: "/review",
} as const;

export type PageId = keyof typeof PAGES;

/** As páginas na barra do topo, a partir de 768 px. No celular não cabem, e o caminho é o rodapé. */
export function ProjectNav({ current }: { current: PageId }) {
  const t = useTranslations("entry.project");
  return (
    <nav aria-label={t("nav")} className="hidden gap-x-6 text-md md:flex">
      {(["how", "desk"] as const).map((page) => (
        <Link
          key={page}
          href={PAGES[page]}
          aria-current={page === current ? "page" : undefined}
          className="inline-flex min-h-11 items-center whitespace-nowrap text-ink-2 underline-offset-[0.3em] hover:text-ink hover:underline aria-[current=page]:font-semibold aria-[current=page]:text-ink"
        >
          {t(page)}
        </Link>
      ))}
    </nav>
  );
}

/** Quem fez, uma página para ver e o código. Fica fora da janela da conversa, e no fim das outras páginas. */
export function ProjectCredits({ page = "how", className }: { page?: PageId; className?: string }) {
  const t = useTranslations("entry.project");
  // A área de toque é maior que a palavra, sem abrir a linha.
  const link =
    "relative whitespace-nowrap underline underline-offset-[3px] after:absolute after:-inset-x-1 after:-inset-y-3 hover:text-ink";
  return (
    <p className={cn("text-sm text-ink-2", className)}>
      {t("byline")}
      {" · "}
      <Link href={PAGES[page]} className={link}>
        {t(page)}
      </Link>
      {" · "}
      <ExternalLink href={GITHUB.author} className={link}>
        {t("github")}
      </ExternalLink>
    </p>
  );
}
