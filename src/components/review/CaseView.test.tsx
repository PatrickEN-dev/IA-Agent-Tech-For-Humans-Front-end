import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REAL } from "@/test/realAnswers";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { ReviewCase } from "@/types/api";
import { CaseView } from "./CaseView";

/** Diz se a decisão está na tela, que é o que o navegador diria ao rolar. */
let onScroll: (isIntersecting: boolean) => void;

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(report: (entries: { isIntersecting: boolean }[]) => void) {
        onScroll = (isIntersecting) => act(() => report([{ isIntersecting }]));
      }
      observe() {}
      disconnect() {}
    }
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Um caso de verdade, gravado de uma API: os motivos dele dizem "do seu score". */
const [WAITING] = REAL.cases.waiting.items;

describe.each(LOCALES)("o pedido na mesa de crédito (%s)", (locale) => {
  const { credit, review } = MESSAGES[locale];

  const why = (changes: Partial<ReviewCase> = {}) => {
    renderIn(locale, <CaseView item={{ ...WAITING, ...changes }} onDecide={vi.fn()} />);
    const heading = screen.getByRole("heading", { name: credit.decision.why });
    const items = within(heading.parentElement!).getAllByRole("listitem");
    return items.map((item) => item.textContent!.replaceAll("\u00a0", " "));
  };

  it("diz os motivos sem chamar de seu o score do cliente, com os mesmos números", () => {
    expect(WAITING.reasons[0].text).toContain("seu score");
    const [above, band] = why();
    expect(above).toMatch(locale === "en" ? /R\$ 15,000\.00.* 720\.$/ : /R\$ 15\.000,00.* 720\.$/);
    expect(band).toMatch(locale === "en" ? /R\$ 22,500\.00/ : /R\$ 22\.500,00/);
    expect(`${above} ${band}`).not.toMatch(/\b(you|your|seu|sua|você)\b/i);
  });

  it("o que mudaria a decisão continua nas palavras do cliente, e o título avisa isso", () => {
    why();
    expect(screen.getByRole("heading", { name: review.case.would_change })).toBeInTheDocument();
  });

  it("o atalho leva o foco à decisão, e some quando ela está na tela ou já foi tomada", () => {
    const open = () => screen.queryByRole("button", { name: review.decision.go });
    Element.prototype.scrollIntoView = vi.fn();
    why();
    fireEvent.click(open()!);
    expect(screen.getByRole("region", { name: review.decision.title })).toHaveFocus();
    onScroll(true);
    expect(open()!.parentElement).toHaveClass("invisible");
    onScroll(false);
    expect(open()!.parentElement).not.toHaveClass("invisible");

    cleanup();
    why({ outcome: "approved" });
    expect(open()).toBeNull();
  });

  it("um motivo sem versão própria, ou sem o número dela, fica como o servidor escreveu", () => {
    const reasons = [
      { code: "MOTIVO_DO_FUTURO", text: "Uma regra nova." },
      { code: "WITHIN_REVIEW_BAND", text: "Texto do servidor." },
    ];
    expect(why({ reasons, review_limit: null })).toEqual(["Uma regra nova.", "Texto do servidor."]);
  });
});
