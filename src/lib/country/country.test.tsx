import { act, render, screen } from "@testing-library/react";
import { NextIntlClientProvider, useTranslations } from "next-intl";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOCALES, MESSAGES, renderIn, US_MESSAGES } from "@/test/render";
import type { Country, Locale } from "@/types/api";
import { maskWhileTyping } from "@/lib/masks";
import { CountryProvider, useCountry, useCountryChoice, useDateTime, useMoney } from "./CountryProvider";
import { looksLikeSsn, mustNotSend, onlyNineDigits } from "./ssn";
import { CountryStore, countryStore, tabStorage, type ChoiceStorage } from "./store";

/** As listas do back-end (design/markets/tools/ssn_rule). Nenhum número daqui pode ser de alguém. */
const CAUGHT = [
  "000-12-3456", "my ssn is 000-12-3456", "900 12 3456", "000.12.3456", "000\u201312\u20133456",
  "ssn 000123456", "the last four of my social is 6789", "ITIN: 900-12-3456",
  "social security number 666 12 3456", "000-12 3456", "000 - 12 - 3456", "000/12/3456",
  "\uff10\uff10\uff10-\uff11\uff12-\uff13\uff14\uff15\uff16", "0\u200b00-12-3456", "SSN: 3456",
  "ssn#000123456", "000-12-3456 04/18/1988", "social security 000123456",
  "meu social security é 000123456", "número do seguro social 000123456", "my social is 000123456",
  "last 4 of my SSN: 3456", "John Smith 000-12-3456", "s.s.n. 000123456", "the ssn I want: 000123456",
];
const CAUGHT_IN_THE_US = [
  "000123456", "it's 666123456 ok", "000 123 456", "000-123456", "AG-000123456", "AG-0001-23456",
  "AG-000-12-3456",
];
const FREE = [
  "97205-1234", "97205", "97205 1234", "503-555-0142", "(503) 555-0142", "+1 503 555 0142",
  "529.982.247-25", "52998224725", "529 982 247 25", "04/18/1988", "1988-04-18", "04181988",
  "AG-4827-1936", "AG48271936", "4827 1936", "R$ 1.234.567,89", "$123,456,789", "$123456789",
  "raise my limit to $12,000", "BA-2026-7F3K9Q", "I make 62,000 a year", "110 45 dollars",
  "social media 2024", "10 20 3000", "I get social security, $1850 a month",
  "social security, 1850 a month", "my social security is 1,850 a month",
  "Social Security benefits of 2400", "I live on social security, 22000 a year",
  "my social life costs 2000 a month", "recebo 1850 de social security",
  "aposentada pelo seguro social, 1621 por mês", "01310-100", "(11) 98765-4321", "11 98765-4321",
  "I don't have an SSN, I make 3000 a month", "why do you need my SSN? I want 5000",
  "I have no social security number. My income is 62000 a year", "não tenho SSN, quero 5000",
];

describe("um número de Social Security não sai do navegador", () => {
  it("nos dois países, quando está escrito como um ou tem o nome", () => {
    for (const country of ["BR", "US"] as const) {
      expect(CAUGHT.filter((text) => !looksLikeSsn(text, country))).toEqual([]);
      expect(FREE.filter((text) => looksLikeSsn(text, country))).toEqual([]);
    }
  });

  it("só em uma sessão americana, quando são nove dígitos soltos", () => {
    expect(CAUGHT_IN_THE_US.filter((text) => !looksLikeSsn(text, "US"))).toEqual([]);
    expect(CAUGHT_IN_THE_US.filter((text) => looksLikeSsn(text, "BR"))).toEqual([]);
  });

  it("na pergunta do ID, nove dígitos em qualquer agrupamento", () => {
    const nine = ["00012-3456", "000.123.456", "000 12 3456", "AG-0001-23456", "000123456"];
    const free = ["529.982.247-25", "52998224725", "AG-4827-1936", "48271936", "4827-1936"];
    expect(nine.filter((text) => !onlyNineDigits(text))).toEqual([]);
    expect(free.filter(onlyNineDigits)).toEqual([]);
    expect(mustNotSend("00012-3456", "US", true)).toBe(true);
    // Fora da pergunta é um ZIP, e no Brasil é um CPF pela metade: os dois seguem.
    expect(mustNotSend("00012-3456", "US")).toBe(false);
    expect(mustNotSend("000.123.456", "BR", true)).toBe(false);
  });

  it.each(["000-12-3456", "000123456", "000 12 3456", "000.12.3456", "000-123456"])(
    "%s, digitado tecla a tecla ou colado no campo do ID",
    (text) => {
      const typed = [...text].reduce(
        (value, key) => maskWhileTyping("customer_id", value + key, value, true),
        ""
      );
      const pasted = maskWhileTyping("customer_id", text, "", true);
      expect(mustNotSend(typed, "US", true), typed).toBe(true);
      expect(mustNotSend(pasted, "US", true), pasted).toBe(true);
    }
  );
});

function memory(saved: Country | null = null): ChoiceStorage & { value: Country | null } {
  return {
    value: saved,
    get() {
      return this.value;
    },
    set(country) {
      this.value = country;
    },
  };
}

describe("o país da tela", () => {
  it("começa pelo idioma, e a escolha manda sobre ele", () => {
    const store = new CountryStore(memory());
    expect([store.current("en"), store.current("pt-BR")]).toEqual(["US", "BR"]);
    store.pick("BR");
    expect([store.current("en"), store.current("pt-BR")]).toEqual(["BR", "BR"]);
  });

  it("a conta em uso manda sobre a escolha, e trocar de idioma não a muda", () => {
    const store = new CountryStore(memory("US"));
    store.hear("BR");
    expect([store.current("en"), store.current("pt-BR")]).toEqual(["BR", "BR"]);
    // Na porta, é esta diferença que diz que a conversa precisa abrir de novo.
    expect(store.wanted("en")).toBe("US");
    store.forget();
    expect(store.current("en")).toBe("US");
  });

  it("uma resposta sem país é de um back-end antigo, que só conhece o Brasil", () => {
    const store = new CountryStore(memory("US"));
    store.hear(undefined);
    expect([store.current("en"), store.getState().supported]).toEqual(["BR", false]);
    // Nem uma conversa nova volta a mostrar dólares que ele não sabe calcular.
    store.forget();
    expect(store.current("en")).toBe("BR");
  });

  it("só avisa quando algo muda", () => {
    const store = new CountryStore(memory());
    const listener = vi.fn();
    store.subscribe(listener);
    store.hear("US");
    store.hear("US");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("a escolha desta aba", () => {
  const open = (path: string) => window.history.replaceState(null, "", path);
  beforeEach(() => sessionStorage.clear());
  afterEach(() => open("/"));

  it("vem do endereço e fica guardada, porque os links de idioma perdem os parâmetros", () => {
    open("/en?country=br&scene=denial");
    expect(tabStorage.get()).toBe("BR");
    open("/pt");
    expect(tabStorage.get()).toBe("BR");
  });

  it("escolher tira o país do endereço, para uma recarga não desfazer a escolha", () => {
    open("/en?country=us&scene=denial");
    tabStorage.set("BR");
    expect(window.location.search).toBe("?scene=denial");
    expect(tabStorage.get()).toBe("BR");
  });

  it("um valor desconhecido não escolhe nada", () => {
    open("/en?country=fr");
    expect(tabStorage.get()).toBeNull();
  });
});

function Probe() {
  const country = useCountry();
  const money = useMoney();
  const when = useDateTime();
  const { canChoose } = useCountryChoice();
  const t = useTranslations("composer");
  return (
    <p>
      {[country, money(15000), when("2026-12-30T17:05:00Z")?.split(",").slice(0, -1).join(",")].join("|")}
      {`|${t("placeholder.income")}|${canChoose}`}
    </p>
  );
}

const page = (locale: Locale) => (
  <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="America/Sao_Paulo">
    <CountryProvider us={US_MESSAGES[locale]}>
      <Probe />
    </CountryProvider>
  </NextIntlClientProvider>
);

describe("os hooks e os textos", () => {
  const shown = () => document.querySelector("p")!.textContent!.replaceAll("\u00a0", " ");

  it.each([
    ["pt-BR", "BR", "BR|R$ 15.000,00|30/12/2026|Renda mensal|false"],
    ["en", "BR", "BR|R$ 15,000.00|30 Dec 2026|Monthly income|false"],
    ["pt-BR", "US", "US|US$ 15.000,00|30/12/2026|Renda antes dos impostos|false"],
    ["en", "US", "US|$15,000.00|Dec 30, 2026|Income before taxes|false"],
  ] as const)("em %s, com uma conta de %s", (locale, country, text) => {
    renderIn(locale, <Probe />, country);
    expect(shown()).toBe(text);
  });

  it("sem dizer o país, renderIn desenha o Brasil, também em inglês", () => {
    renderIn("en", <Probe />);
    expect(screen.getByText(/^BR/)).toBeInTheDocument();
  });

  it("a página sai do build no país do idioma, e depois segue o que a API diz", () => {
    expect(renderToString(page("en"))).toContain("US|$15,000.00");
    expect(renderToString(page("pt-BR"))).toContain("BR|R$");

    render(page("en"));
    expect(shown()).toMatch(/^US\|.*false$/);
    act(() => countryStore.hear("US"));
    expect(shown()).toMatch(/^US\|.*true$/);
    act(() => countryStore.hear(undefined));
    expect(shown()).toMatch(/^BR\|R\$ .*Monthly income\|false$/);
  });
});

describe("os textos americanos", () => {
  it.each(LOCALES)("%s: nenhum grupo está nas duas partes", async (locale) => {
    const [chat, screens] = await Promise.all([
      import(`../../../messages/us/chat.${locale}.json`),
      import(`../../../messages/us/screens.${locale}.json`),
    ]);
    const groups = [...Object.keys(chat.default), ...Object.keys(screens.default)];
    expect(new Set(groups).size).toBe(groups.length);
  });
});
