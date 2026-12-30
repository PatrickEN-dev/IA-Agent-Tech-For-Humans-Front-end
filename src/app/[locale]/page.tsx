import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { ChatContainer } from "@/components/chat/ChatContainer";
import { pageMetadata } from "@/i18n/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return pageMetadata({
    locale: await getLocale(),
    path: "/",
    title: t("title"),
    description: t("description"),
  });
}

export default function Home() {
  const t = useTranslations("conversation");
  return (
    <main className="flex min-h-[100dvh] flex-col">
      <h1 className="sr-only">{t("heading")}</h1>
      <ChatContainer />
    </main>
  );
}
