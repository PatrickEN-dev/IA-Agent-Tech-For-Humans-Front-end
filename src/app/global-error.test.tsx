import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LOCALES, MESSAGES } from "@/test/render";
import GlobalError from "./global-error";

afterEach(cleanup);

describe.each(LOCALES)("falha que derruba o layout (%s)", (locale) => {
  it("fala o idioma do endereço, com o mesmo texto do catálogo", () => {
    window.history.replaceState(null, "", locale === "en" ? "/en/review" : "/pt");
    render(<GlobalError />, { container: document });

    const { title, text, retry } = MESSAGES[locale].crash;
    expect(document.documentElement.lang).toBe(locale);
    expect(screen.getByRole("alert")).toHaveTextContent(`${title}${text}`);
    expect(screen.getByRole("button", { name: retry })).toBeEnabled();
  });
});
