import { useTranslations } from "next-intl";

/** Quem escreve que o cartão foi roubado pode estar falando sério: aqui ninguém bloqueia nada. */
export function UrgentNotice() {
  const t = useTranslations("review.urgent");
  return (
    <p className="rounded border border-danger/40 border-l-4 border-l-danger bg-danger-tint px-3 py-2.5 text-sm leading-relaxed text-ink">
      <strong className="font-semibold">{t("title")}</strong> {t("text")}
    </p>
  );
}
