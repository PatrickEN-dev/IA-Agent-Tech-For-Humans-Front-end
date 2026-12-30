import type { Metadata } from "next";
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
  return <ChatContainer />;
}
