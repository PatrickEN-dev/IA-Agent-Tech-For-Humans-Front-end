import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import type { Locale } from "@/types/api";
import { MESSAGES } from "./messages";

export { LOCALES, MESSAGES } from "./messages";

/** Desenha um componente com o catálogo de verdade do idioma. */
export function renderIn(locale: Locale, element: ReactElement) {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="America/Sao_Paulo">
      {element}
    </NextIntlClientProvider>
  );
}
