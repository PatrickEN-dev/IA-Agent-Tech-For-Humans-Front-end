import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";

/** Abaixo do pedido que espera uma pessoa: o caminho para o visitante ser essa pessoa. */
export function AnalystHandoff() {
  const t = useTranslations("review.handoff");
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
      <p className="flex-1 basis-60 text-pretty">{t("text")}</p>
      <Link href="/review" className={buttonVariants({ variant: "secondary" })}>
        {t("action")}
      </Link>
    </div>
  );
}
