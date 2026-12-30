import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { creditApi } from "@/services/credit.service";
import { decision } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { Decision, Locale, Simulation } from "@/types/api";
import { DecisionCard } from "./DecisionCard";

const SIMULATION: Simulation = {
  current_limit: 500,
  score_now: 315,
  score_after: 315,
  ceiling_now: 1000,
  ceiling_after: 1000,
  review_limit: null,
  outcome: "denied",
  factors: [],
  next_band: { score: 400, limit: 3000, points_missing: 85 },
  best_case: { score: 549, ceiling: 5000 },
  counterfactuals: [{ code: "X", text: "Nem a melhor entrevista chega lá.", reachable: false }],
};

const simulate = vi.spyOn(creditApi, "simulate");
const requestReview = vi.spyOn(creditApi, "requestReview");

function show(locale: Locale, overrides: Partial<Decision> = {}) {
  const onChange = vi.fn();
  renderIn(
    locale,
    <DecisionCard decision={decision(overrides)} sessionId="S1" onChange={onChange} />
  );
  return onChange;
}

// O jsdom ainda não abre <dialog>. Foco preso, Esc e fundo inerte são testados no navegador (e2e).
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  simulate.mockReset().mockResolvedValue(SIMULATION);
  requestReview.mockReset();
});

afterEach(cleanup);

describe.each(LOCALES)("pedir revisão humana (%s)", (locale) => {
  const copy = MESSAGES[locale].credit.review;

  it("envia o motivo e entrega a decisão já em análise", async () => {
    const waiting = decision({ outcome: "pending_review", can_request_review: false });
    requestReview.mockResolvedValue(waiting);
    const onChange = show(locale);
    fireEvent.click(button(copy.open));
    fireEvent.change(screen.getByRole("textbox", { name: copy.reason }), {
      target: { value: "  Mudei de emprego.  " },
    });
    fireEvent.click(button(copy.send));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(waiting));
    expect(requestReview).toHaveBeenCalledWith("S1", "BA-2026-7F3K9Q", "Mudei de emprego.", {
      locale,
    });
    expect(screen.getByText(copy.sent)).toHaveFocus();
  });

  it("uma falha explica o que houve e guarda o que foi escrito", async () => {
    requestReview.mockRejectedValueOnce(new HttpError("http", 404, "Not Found"));
    const onChange = show(locale);
    fireEvent.click(button(copy.open));
    const field = screen.getByRole("textbox", { name: copy.reason });
    fireEvent.change(field, { target: { value: "Motivo" } });
    fireEvent.click(button(copy.send));

    expect(await screen.findByRole("alert")).toHaveTextContent(copy.unavailable);
    expect(field).toHaveValue("Motivo");
    expect(button(copy.send)).toHaveAttribute("aria-disabled", "false");
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("quais botões aparecem", () => {
  const { review, simulator } = MESSAGES["pt-BR"].credit;
  const names = () => screen.queryAllByRole("button").map((found) => found.textContent);

  it("só pede revisão quando o servidor diz que dá", () => {
    show("pt-BR", { can_request_review: false });
    expect(names()).toContain(simulator.open);
    expect(names()).not.toContain(review.open);
  });

  it("em modo de leitura não há botão de cliente", () => {
    renderIn("pt-BR", <DecisionCard decision={decision()} readOnly />);
    expect(names()).toEqual([MESSAGES["pt-BR"].credit.decision.copy]);
  });

  it("uma redução de limite não tem o que simular", () => {
    show("pt-BR", { kind: "limit_decrease", can_request_review: false });
    expect(names()).toEqual([MESSAGES["pt-BR"].credit.decision.copy]);
  });
});

describe.each(LOCALES)("simulador (%s)", (locale) => {
  const copy = MESSAGES[locale].credit.simulator;
  const open = async () => {
    fireEvent.click(button(copy.open));
    return screen.findByText(copy.outcome.denied);
  };
  const lastRequest = () => simulate.mock.lastCall![1];

  it("parte do valor da decisão, sem inventar respostas de entrevista", async () => {
    show(locale);
    await open();
    expect(screen.getByRole("dialog", { name: copy.title })).toHaveAccessibleDescription(copy.note);
    expect(simulate.mock.calls.map(([, request]) => request)).toEqual([{ requested_limit: 15000 }]);
    expect(screen.getByRole("dialog")).toHaveTextContent(MESSAGES[locale].credit.counterfactual.unreachable);
  });

  it("arrastar pergunta uma vez só, quando o cliente para, e cancela a pergunta anterior", async () => {
    show(locale);
    await open();
    const slider = screen.getByRole("slider");
    for (const value of ["900", "800", "700"]) fireEvent.change(slider, { target: { value } });
    await waitFor(() => expect(lastRequest()).toEqual({ requested_limit: 700 }));
    expect(simulate).toHaveBeenCalledTimes(2);

    const { signal } = simulate.mock.lastCall![2];
    fireEvent.change(slider, { target: { value: "600" } });
    expect(signal!.aborted).toBe(true);
  });

  it("um valor digitado vale o que parece, no idioma que for", async () => {
    show(locale);
    await open();
    const field = screen.getByRole("textbox", { name: copy.amount });
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "4.500" } });
    await waitFor(() => expect(lastRequest()).toEqual({ requested_limit: 4500 }));

    fireEvent.change(field, { target: { value: "abc" } });
    expect(field).toHaveAccessibleDescription(copy.not_a_number);
  });

  it("incluir a entrevista manda as respostas, avisando que são um exemplo", async () => {
    show(locale);
    await open();
    expect(screen.queryByText(copy.example)).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: copy.with_interview }));
    expect(screen.getByText(copy.example)).toBeInTheDocument();
    const debts = screen.getByRole("group", { name: copy.debts });
    fireEvent.click(debts.querySelectorAll("input")[1]);

    await waitFor(() =>
      expect(lastRequest().profile).toEqual({
        renda_mensal: 4000,
        tipo_emprego: "CLT",
        despesas: 1500,
        num_dependentes: 0,
        tem_dividas: true,
      })
    );
  });

  it("diz quando nem a melhor entrevista ajuda", async () => {
    simulate.mockResolvedValue({ ...SIMULATION, best_case: { score: 300, ceiling: 1000 } });
    show(locale);
    await open();
    const [before] = copy.best_does_not_help.split("{ceiling}");
    expect(screen.getByRole("dialog")).toHaveTextContent(before.trim());
  });

  it("uma falha tem saída, e o servidor antigo não quebra a tela", async () => {
    simulate.mockRejectedValueOnce(new HttpError("http", 404, "Not Found"));
    show(locale);
    fireEvent.click(button(copy.open));
    expect(await screen.findByRole("alert")).toHaveTextContent(copy.failure.unexpected);

    fireEvent.click(button(MESSAGES[locale].conversation.try_again));
    expect(await screen.findByText(copy.outcome.denied)).toBeInTheDocument();
  });

  it("fechar tira a folha da tela", async () => {
    show(locale);
    await open();
    fireEvent.click(button(copy.close));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
