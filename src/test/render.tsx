import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import { CountryScope } from "@/lib/country/CountryProvider";
import type { Country, Locale } from "@/types/api";
import { MESSAGES, US_MESSAGES } from "./messages";

export { LOCALES, MESSAGES, US_MESSAGES } from "./messages";

/** Desenha um componente com o catálogo de verdade do idioma. Sem país, é o Brasil. */
export function renderIn(locale: Locale, element: ReactElement, country: Country = "BR") {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="America/Sao_Paulo">
      <CountryScope country={country} us={US_MESSAGES[locale]}>
        {element}
      </CountryScope>
    </NextIntlClientProvider>
  );
}
