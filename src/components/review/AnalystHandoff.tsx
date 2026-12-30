import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Abaixo do pedido que espera uma pessoa: o caminho para o visitante ser essa pessoa. */
export function AnalystHandoff() {
  const t = useTranslations("review.handoff");
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded border border-line bg-surface px-4 py-3 text-sm leading-relaxed">
      <p className="min-w-0 flex-1 basis-48 text-ink">{t("text")}</p>
      <Link href="/review" className={cn(buttonVariants({ variant: "secondary" }), "h-11")}>
        {t("action")}
      </Link>
    </div>
  );
}
