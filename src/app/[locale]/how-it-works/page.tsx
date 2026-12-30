import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { HowItWorks } from "@/components/how/HowItWorks";
import { pageMetadata } from "@/i18n/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("how.meta");
  return pageMetadata({
    locale: await getLocale(),
    path: "/how-it-works",
    title: t("title"),
    description: t("description"),
  });
}

export default function HowItWorksPage() {
  return <HowItWorks />;
}
