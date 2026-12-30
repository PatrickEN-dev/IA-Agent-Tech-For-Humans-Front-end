import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import ErrorScreen from "./error";

afterEach(cleanup);

describe.each(LOCALES)("tela de falha (%s)", (locale) => {
  it("diz o que aconteceu e oferece uma saída, no idioma da página", () => {
    const { title, text, retry } = MESSAGES[locale].crash;
    renderIn(locale, <ErrorScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(`${title}${text}`);
    expect(screen.getByRole("button", { name: retry })).toBeEnabled();
  });
});
