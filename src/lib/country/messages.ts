import type { Messages } from "next-intl";
import type { Locale } from "@/types/api";
import chatEn from "../../../messages/us/chat.en.json";
import chatPt from "../../../messages/us/chat.pt-BR.json";
import screensEn from "../../../messages/us/screens.en.json";
import screensPt from "../../../messages/us/screens.pt-BR.json";

type PartOf<T> = { [Key in keyof T]?: T[Key] extends string ? string : PartOf<T[Key]> };

/** Os textos que mudam em uma conta americana. O resto continua vindo do catálogo comum. */
export type UsMessages = PartOf<Messages>;

/** As duas partes não repetem nenhum grupo: a conversa em uma, as outras telas na outra. */
export const US_MESSAGES: Record<Locale, UsMessages> = {
  "pt-BR": { ...chatPt, ...screensPt },
  en: { ...chatEn, ...screensEn },
};
