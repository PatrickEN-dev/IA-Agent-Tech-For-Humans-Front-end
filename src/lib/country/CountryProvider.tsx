"use client";

import { createContext, use, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { NextIntlClientProvider, useLocale, useMessages } from "next-intl";
import { formatDateTime, formatMoney } from "@/lib/format";
import type { Country } from "@/types/api";
import type { UsMessages } from "./messages";
import { overlay } from "./overlay";
import { countryStore, NOTHING_KNOWN } from "./store";
import { DEFAULT_COUNTRY } from "./table";

/** Fora do provedor, como na 404 global, vale o Brasil: é o que uma resposta sem país quer dizer. */
const CountryContext = createContext<Country>("BR");

interface ScopeProps {
  country: Country;
  us: UsMessages;
  children: ReactNode;
}

/** Um pedaço da tela que mostra um país: o valor dos hooks e os textos dele. */
export function CountryScope({ country, us, children }: ScopeProps) {
  const locale = useLocale();
  const common = useMessages();
  const messages = useMemo(
    () => (country === "US" ? overlay(common, us) : common),
    [country, common, us]
  );
  return (
    <CountryContext value={country}>
      <NextIntlClientProvider locale={locale} messages={messages}>
        {children}
      </NextIntlClientProvider>
    </CountryContext>
  );
}

/**
 * O país de toda a página.
 *
 * Ela sai pronta do build, uma por idioma, antes de haver visitante: /en sai americana e /pt,
 * brasileira. Uma escolha diferente entra logo depois que o app assume, sem erro de hidratação.
 */
export function CountryProvider({ us, children }: Omit<ScopeProps, "country">) {
  const locale = useLocale();
  const country = useSyncExternalStore(
    countryStore.subscribe,
    () => countryStore.current(locale),
    () => DEFAULT_COUNTRY[locale]
  );
  return (
    <CountryScope country={country} us={us}>
      {children}
    </CountryScope>
  );
}

/** O país do que está na tela: o da conta em uso ou, na porta, o escolhido. */
export function useCountry(): Country {
  return use(CountryContext);
}

/**
 * Para o controle da primeira tela. Ele só aparece quando a API diz que conhece países, porque um
 * back-end antigo abriria o Brasil de qualquer jeito.
 */
export function useCountryChoice() {
  const { supported } = useSyncExternalStore(
    countryStore.subscribe,
    countryStore.getState,
    () => NOTHING_KNOWN
  );
  return { country: useCountry(), canChoose: supported === true };
}

/** Escreve um valor na moeda da conta. Um cartão que traz o próprio país passa o dele. */
export function useMoney(country?: Country): (value: number) => string {
  const locale = useLocale();
  const current = useCountry();
  return (value) => formatMoney(value, locale, country ?? current);
}

/** Data e hora de um registro, na ordem que o país da conta usa. `null` se não é uma data. */
export function useDateTime(country?: Country): (value: string) => string | null {
  const locale = useLocale();
  const current = useCountry();
  return (value) => formatDateTime(value, locale, country ?? current);
}
