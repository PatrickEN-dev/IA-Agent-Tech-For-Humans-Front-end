import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export const GITHUB = {
  author: "https://github.com/PatrickEN-dev",
  front: "https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end",
  back: "https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end",
};

const TEXT_LINK =
  "rounded-sm font-medium text-navy-ink underline underline-offset-4 hover:decoration-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink";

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

export function HowItWorksLink({ children }: { children: ReactNode }) {
  return (
    <Link href="/how-it-works" className={TEXT_LINK}>
      {children}
    </Link>
  );
}

/**
 * Na barra do topo, antes do login. No celular a mesma informação abre a tela inicial, e durante a
 * conversa ela está no painel ao lado: a barra já tem o nome do cliente e a saída para mostrar.
 */
export function ProjectNav() {
  const t = useTranslations("entry.project");
  const link =
    "inline-flex h-11 items-center rounded px-1.5 text-white/85 transition-colors hover:text-white hover:underline hover:underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-white";

  return (
    <nav aria-label={t("nav")} className="hidden items-center gap-2 md:flex">
      <Link href="/how-it-works" className={link}>
        {t("how")}
      </Link>
      <ExternalLink href={GITHUB.author} className={link}>
        {t("github")}
      </ExternalLink>
    </nav>
  );
}

/** Quem fez, onde está o código e como funciona, em uma frase. */
export function ProjectByline({ className }: { className?: string }) {
  const t = useTranslations("entry.project");
  return (
    <p className={cn("text-ink-muted", className)}>
      {t.rich("byline", {
        author: (text) => <ExternalLink href={GITHUB.author}>{text}</ExternalLink>,
        front: (text) => <ExternalLink href={GITHUB.front}>{text}</ExternalLink>,
        back: (text) => <ExternalLink href={GITHUB.back}>{text}</ExternalLink>,
        how: (text) => <HowItWorksLink>{text}</HowItWorksLink>,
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
