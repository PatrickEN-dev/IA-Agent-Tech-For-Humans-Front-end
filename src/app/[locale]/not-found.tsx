import { getLocale } from "next-intl/server";
import { NotFoundNotice } from "@/components/entry/NotFoundNotice";

/** Para uma página que existe, mas não com aquele dado. O endereço desconhecido é da 404 global. */
export default async function NotFound() {
  return <NotFoundNotice locale={await getLocale()} />;
}
