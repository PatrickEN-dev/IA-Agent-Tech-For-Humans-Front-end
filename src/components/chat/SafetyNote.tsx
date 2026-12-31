import { useTranslations } from "next-intl";

/** O que o assistente nunca pede, no fim do painel de quem já entrou. */
export function SafetyNote() {
  const t = useTranslations("panel");
  return (
    <section>
      <h2 className="font-bold">{t("safety")}</h2>
      <p className="mt-0.5 text-sm text-ink-2">{t("safety_text")}</p>
    </section>
  );
}
