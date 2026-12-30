import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("not_found");
  return (
    <main className="grid min-h-[100dvh] place-items-center px-6">
      <div className="max-w-md rounded border border-line bg-surface p-6">
        <h1 className="text-lg font-semibold text-ink">{t("title")}</h1>
        <p className="mt-1 text-sm text-ink-muted">{t("text")}</p>
        <Link
          href="/"
          className="mt-4 inline-block text-sm font-medium text-navy-ink underline underline-offset-4"
        >
          {t("back")}
        </Link>
      </div>
    </main>
  );
}
