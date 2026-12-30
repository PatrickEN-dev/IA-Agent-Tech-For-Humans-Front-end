import { describe, expect, it } from "vitest";
import type { Failure } from "@/lib/conversation/failure";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import { useFailureText } from "./useFailureText";

function Text({ failure }: { failure: Failure }) {
  return <p>{useFailureText()(failure)}</p>;
}

describe.each(LOCALES)("a frase de um cliente bloqueado (%s)", (locale) => {
  const copy = MESSAGES[locale].errors;
  const locked = (retryAfterSeconds: number | null, detail: string | null = null) => {
    const failure: Failure = { reason: "customer_locked", detail, retryAfterSeconds };
    return renderIn(locale, <Text failure={failure} />).container.textContent!;
  };

  it("diz em quantos minutos voltar, mesmo quando a API explica sem dizer quantos", () => {
    const text = locked(900, "bloqueado por alguns minutos");
    expect(text).toMatch(/ 15 (minutos|minutes)/);
    expect(text).not.toContain("alguns minutos");
    expect(locked(61)).toMatch(/ 2 (minutos|minutes)/);
    expect(locked(30)).toMatch(/ 1 (minuto|minute)[ ,]/);
  });

  it("sem o tempo, vale a frase da API, e sem ela a daqui, que não fala em pressa", () => {
    expect(locked(null, "explicação da API")).toBe("explicação da API");
    expect(locked(null)).toBe(copy.customer_locked);
    expect(copy.customer_locked).not.toBe(copy.rate_limited);
  });
});
