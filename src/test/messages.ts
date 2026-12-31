import type { Locale } from "@/types/api";
import en from "../../messages/en.json";
import ptBR from "../../messages/pt-BR.json";

export { US_MESSAGES } from "@/lib/country/messages";

export const LOCALES: Locale[] = ["pt-BR", "en"];
/** Os catálogos de verdade, para que um teste nunca repita uma frase que pode mudar. */
export const MESSAGES = { "pt-BR": ptBR, en };
