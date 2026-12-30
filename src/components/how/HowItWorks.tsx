import { useTranslations } from "next-intl";
import { GuardLab } from "@/components/lab/GuardLab";
import { GITHUB, TEXT_LINK } from "@/components/site/links";
import { ExternalLink, PageLink } from "@/components/site/ProjectLinks";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Link } from "@/i18n/navigation";
import { EvalResults } from "./EvalResults";
import { LiveNumbers } from "./LiveNumbers";
import { Section, SECTIONS, Text } from "./Section";

function WhoDoesWhat() {
  const t = useTranslations("how.rules");
  const columns = [
    { title: t("code_title"), items: [t("code_1"), t("code_2"), t("code_3"), t("code_4")] },
    { title: t("model_title"), items: [t("model_1"), t("model_2"), t("model_3")] },
  ];
  return (
    <div className="grid gap-x-8 gap-y-5 text-sm leading-relaxed sm:grid-cols-2">
      {columns.map(({ title, items }) => (
        <div key={title}>
          <h3 className="font-semibold">{title}</h3>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {items.map((item) => (
              <li key={item} className="py-2">
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function PolicyOutcomes() {
  const t = useTranslations("how.policy");
  const rows = (["approved", "review", "denied"] as const).map((outcome) => ({
    outcome,
    when: t(`${outcome}.when`),
    then: t(`${outcome}.then`),
  }));
  return (
    <dl className="divide-y divide-line border-y border-line text-sm leading-relaxed">
      {rows.map(({ outcome, when, then }) => (
        <div key={outcome} className="grid gap-x-8 gap-y-0.5 py-2.5 sm:grid-cols-2">
          <dt className="text-ink-muted">{when}</dt>
          <dd className="font-medium">{then}</dd>
        </div>
      ))}
    </dl>
  );
}

/** O que ficou de fora de propósito, com o motivo: também é uma decisão de projeto. */
function Omitted() {
  const t = useTranslations("how.omitted");
  return (
    <dl className="max-w-[68ch] divide-y divide-line border-y border-line">
      {(["agents", "vectors", "streaming", "insights"] as const).map((idea) => (
        <div key={idea} className="py-3">
          <dt className="font-medium">{t(`${idea}.what`)}</dt>
          <dd className="mt-0.5 text-ink-muted">{t(`${idea}.why`)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Contents() {
  const t = useTranslations("how");
  return (
    <nav aria-label={t("contents")} className="sticky top-6 text-sm">
      <p className="px-3 font-semibold text-ink">{t("contents")}</p>
      <ul className="mt-2 border-l border-line-strong">
        {SECTIONS.map((id) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="block px-3 py-1.5 leading-snug text-ink-muted transition-colors hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink"
            >
              {t(`${id}.title`)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * A página que explica o projeto.
 *
 * O texto sai pronto do build e não depende da API: quem chega com o servidor dormindo lê tudo, e
 * os números entram quando ele responde.
 */
export function HowItWorks() {
  const t = useTranslations("how");
  const limits = (["guard", "privacy", "declared", "memory", "sleep", "devices"] as const).map(
    (limit) => t(`limits.${limit}`)
  );

  return (
    <>
      <SiteHeader current="how" />
      <div className="mx-auto w-full max-w-6xl gap-8 md:p-4 lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:py-8">
        <div className="hidden lg:block">
          <Contents />
        </div>
        <main className="min-w-0 bg-surface md:rounded md:border md:border-line">
          <div className="px-4 py-8 md:px-8 md:py-10">
            <h1 className="text-2xl font-semibold tracking-tight text-ink md:text-3xl">
              {t("title")}
            </h1>
            <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-ink">{t("thesis")}</p>
            <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-ink-muted">
              {t("fictional")}
            </p>
            {/* Na barra do topo este link só cabe a partir de 768 px. */}
            <Link href="/" className={`${TEXT_LINK} mt-2 inline-block py-3 text-sm md:hidden`}>
              {t("open_assistant")}
            </Link>
          </div>

          <Section id="rules">
            <Text>{t("rules.text")}</Text>
            <Text>{t("rules.fallback")}</Text>
            <WhoDoesWhat />
          </Section>

          <Section id="guard">
            <Text>{t("guard.text")}</Text>
            <Text>{t("guard.claim")}</Text>
            <GuardLab />
          </Section>

          <Section id="policy">
            <Text>{t("policy.text")}</Text>
            <PolicyOutcomes />
            <Text>{t("policy.interview")}</Text>
          </Section>

          <Section id="review">
            <Text>{t("review.text")}</Text>
            <Text>{t("review.authority")}</Text>
            <Text>
              {t.rich("review.try", {
                desk: (text) => <PageLink href="/review">{text}</PageLink>,
              })}
            </Text>
          </Section>

          <Section id="evals">
            <Text>{t("evals.text")}</Text>
            <Text>{t("evals.authorship")}</Text>
            <EvalResults />
          </Section>

          <Section id="live">
            <Text>{t("live.text")}</Text>
            <LiveNumbers />
          </Section>

          <Section id="limits">
            <ul className="max-w-[68ch] list-disc space-y-2 pl-5 marker:text-ink-muted">
              {limits.map((limit) => (
                <li key={limit}>{limit}</li>
              ))}
            </ul>
          </Section>

          <Section id="omitted">
            <Omitted />
          </Section>

          <Section id="code">
            <ul className="space-y-1">
              {(["back", "front"] as const).map((repository) => (
                <li key={repository} className="flex flex-wrap items-baseline gap-x-3">
                  <ExternalLink href={GITHUB[repository]} className={`${TEXT_LINK} py-2`}>
                    {t(`code.${repository}.name`)}
                  </ExternalLink>
                  <span className="text-sm text-ink-muted">{t(`code.${repository}.stack`)}</span>
                </li>
              ))}
            </ul>
          </Section>
        </main>
      </div>
      <SiteFooter current="how" />
    </>
  );
}
