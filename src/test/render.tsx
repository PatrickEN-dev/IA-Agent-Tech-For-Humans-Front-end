import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import en from "../../messages/en.json";
import ptBR from "../../messages/pt-BR.json";
import type { Locale } from "@/types/api";

export const LOCALES: Locale[] = ["pt-BR", "en"];
export const MESSAGES = { "pt-BR": ptBR, en };

/** Desenha um componente com o catálogo de verdade do idioma. */
export function renderIn(locale: Locale, element: ReactElement) {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="America/Sao_Paulo">
      {element}
    </NextIntlClientProvider>
  );
}
