import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ReviewDesk } from "@/components/review/ReviewDesk";
import { pageMetadata } from "@/i18n/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("review");
  return pageMetadata({
    locale: await getLocale(),
    path: "/review",
    title: t("meta_title"),
    description: t("meta_description"),
  });
}

export default function ReviewPage() {
  return <ReviewDesk />;
}
