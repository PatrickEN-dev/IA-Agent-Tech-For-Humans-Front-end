import { useTranslations } from "next-intl";
import { GuardLab } from "@/components/lab/GuardLab";
import { GITHUB } from "@/components/site/links";
import { ExternalLink, PageLink } from "@/components/site/ProjectLinks";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ApprovedIcon, DeniedIcon, HumanReviewIcon } from "@/components/ui/OutcomeIcons";
import { Link } from "@/i18n/navigation";
import { EvalResults } from "./EvalResults";
import { LiveNumbers } from "./LiveNumbers";
import { Bullets, PAGE_COLUMN, Section, SECTIONS, Text } from "./Section";

function WhoDoesWhat() {
  const t = useTranslations("how.rules");
  const columns = [
    { title: t("code_title"), items: [t("code_1"), t("code_2"), t("code_3"), t("code_4")] },
    { title: t("model_title"), items: [t("model_1"), t("model_2"), t("model_3")] },
  ];
  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
      {columns.map(({ title, items }) => (
        <div key={title}>
          <h3 className="border-b-2 border-ink pb-1.5 font-bold">{title}</h3>
          <ul className="pt-1.5">
            {items.map((item) => (
              <li key={item} className="py-[5px]">
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const OUTCOMES = [
  { outcome: "approved", Icon: ApprovedIcon },
  { outcome: "review", Icon: HumanReviewIcon },
  { outcome: "denied", Icon: DeniedIcon },
] as const;

/** As três respostas que a política pode dar, com o mesmo desenho que elas têm na conversa. */
function PolicyOutcomes() {
  const t = useTranslations("how.policy");
  return (
    <dl className="space-y-3 sm:space-y-2">
      {OUTCOMES.map(({ outcome, Icon }) => (
        <div key={outcome} className="sm:grid sm:grid-cols-[15rem_minmax(0,1fr)] sm:gap-x-6">
          <dt className="flex items-center gap-2.5 font-bold">
            <Icon />
            {t(`${outcome}.then`)}
          </dt>
          <dd className="max-sm:pl-[1.875rem]">{t(`${outcome}.when`)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** O que ficou de fora de propósito, com o motivo: também é uma decisão de projeto. */
function Omitted() {
  const t = useTranslations("how.omitted");
  return (
    <dl className="grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-2">
      {(["agents", "vectors", "streaming", "insights"] as const).map((idea) => (
        <div key={idea}>
          <dt className="font-bold">{t(`${idea}.what`)}</dt>
          <dd className="mt-0.5">{t(`${idea}.why`)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Contents() {
  const t = useTranslations("how");
  return (
    <nav aria-label={t("contents")} className="sticky top-5 pt-2.5 text-md leading-[1.35] short:static">
      <p className="font-bold">{t("contents")}</p>
      <ul className="mt-1">
        {SECTIONS.map((id) => (
          <li key={id}>
            <a
              href={`#${id}`}
              className="block py-1.5 text-ink-2 underline-offset-[0.22em] hover:text-ink hover:underline touch:py-3"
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
      <div className="pt-1.5 min-[1100px]:grid min-[1100px]:grid-cols-[calc(var(--gutter)+13rem)_minmax(0,1fr)]">
        <div className="hidden pl-gutter min-[1100px]:block">
          <Contents />
        </div>
        <main className="min-w-0 pb-8 md:pb-16">
          <div className={PAGE_COLUMN}>
            <h1 className="text-[2rem] font-bold leading-[1.12] tracking-[-0.024em] md:text-6xl">
              {t("title")}
            </h1>
            <p className="mt-3.5 max-w-[33em] text-pretty text-[1.125rem] leading-[1.45] md:text-[1.25rem]">
              {t("thesis")}
            </p>
            <p className="mt-2.5 max-w-[44em] text-sm text-ink-2">{t("fictional")}</p>
            {/* Na barra do topo este link só cabe a partir de 768 px. */}
            <Link href="/" className="link mt-1 md:hidden">
              {t("open_assistant")}
            </Link>
          </div>

          <Section
            id="guard"
            intro={
              <>
                <Text>{t("guard.text")}</Text>
                <Text>{t("guard.claim")}</Text>
              </>
            }
          >
            <GuardLab />
          </Section>

          <Section
            id="rules"
            intro={
              <>
                <Text>{t("rules.text")}</Text>
                <Text>{t("rules.fallback")}</Text>
              </>
            }
          >
            <WhoDoesWhat />
          </Section>

          <Section id="policy" intro={<Text>{t("policy.text")}</Text>}>
            <PolicyOutcomes />
            <Text>{t("policy.interview")}</Text>
          </Section>

          <Section
            id="review"
            intro={
              <>
                <Text>{t("review.text")}</Text>
                <Text>{t("review.authority")}</Text>
                <Text>
                  {t.rich("review.try", {
                    desk: (text) => <PageLink href="/review">{text}</PageLink>,
                  })}
                </Text>
              </>
            }
          />

          <Section
            id="evals"
            intro={
              <>
                <Text>{t("evals.text")}</Text>
                <Text>{t("evals.authorship")}</Text>
              </>
            }
          >
            <EvalResults />
          </Section>

          <Section id="live" intro={<Text>{t("live.text")}</Text>}>
            <LiveNumbers />
          </Section>

          <Section id="limits">
            <Bullets items={limits} />
          </Section>

          <Section id="omitted">
            <Omitted />
          </Section>

          <Section id="code">
            <ul className="grid grid-cols-1 gap-x-10 gap-y-3 md:grid-cols-2">
              {(["back", "front"] as const).map((repository) => (
                <li key={repository}>
                  <ExternalLink href={GITHUB[repository]} className="link">
                    {t(`code.${repository}.name`)}
                  </ExternalLink>
                  <p className="text-sm text-ink-2">{t(`code.${repository}.stack`)}</p>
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
