import type messages from "../../messages/pt-BR.json";
import type { routing } from "../i18n/routing";

// Chave de mensagem que não existe no catálogo vira erro de tipo, não texto faltando na tela.
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
