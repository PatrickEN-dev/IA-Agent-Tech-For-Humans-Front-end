import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * O aviso de papel trocado.
 *
 * Ele não fecha: a mesma pessoa pede e aprova, e sem ele a página pareceria dizer que um banco
 * funciona assim.
 */
export function RoleNotice() {
  const t = useTranslations("review");
  return (
    <div className="border-b border-line bg-accent/10">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5">
        <p className="min-w-0 flex-1 basis-64 text-sm leading-relaxed text-ink">{t("banner")}</p>
        <Link href="/" className={cn(buttonVariants({ variant: "secondary" }), "h-11")}>
          {t("back")}
        </Link>
      </div>
    </div>
  );
}
