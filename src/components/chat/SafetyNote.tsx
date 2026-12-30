import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** O que o assistente nunca pede, no fim do painel lateral, antes e depois do login. */
export function SafetyNote({ embedded }: { embedded?: boolean }) {
  const t = useTranslations("panel");
  return (
    <section className="px-4 py-3 text-xs leading-relaxed text-ink-muted">
      <h2 className={cn("text-ink", embedded ? "text-sm font-semibold" : "font-medium")}>
        {t("safety")}
      </h2>
      <p className="mt-1">{t("safety_text")}</p>
    </section>
  );
}
