import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { creditApi } from "@/services/credit.service";
import { decision } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn, US_MESSAGES } from "@/test/render";
import type { Country, Decision, Locale, Simulation } from "@/types/api";
import { DecisionCard } from "./DecisionCard";

const SIMULATION: Simulation = {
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

/** Como na conversa: a decisão que muda volta para o card. */
function Conversation({ initial, limitToday, hasOpenCase, onChange }: {
  initial: Decision;
  limitToday: number;
  hasOpenCase?: boolean;
  onChange: (decision: Decision, locale: Locale) => void;
}) {
  const [current, setCurrent] = useState(initial);
  return (
    <>
      <DecisionCard
        decision={current}
        sessionId="S1"
        limitToday={limitToday}
        hasOpenCase={hasOpenCase}
        onChange={(changed, locale) => {
          setCurrent(changed);
          onChange(changed, locale);
        }}
      />
      <button
        data-testid="analyst"
        onClick={() => setCurrent({ ...current, outcome: "approved", decided_by: "analyst" })}
      />
    </>
  );
}

function show(
  locale: Locale,
  overrides: Partial<Decision> = {},
  limitToday = 500,
  hasOpenCase = false,
  country: Country = "BR"
) {
  const onChange = vi.fn();
  renderIn(
    locale,
    <Conversation
      initial={decision(overrides)}
      limitToday={limitToday}
      hasOpenCase={hasOpenCase}
      onChange={onChange}
    />,
    country
  );
  return onChange;
}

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

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(waiting, locale));
    expect(requestReview).toHaveBeenCalledWith("S1", "BA-2026-7F3K9Q", "Mudei de emprego.", {
      locale,
    });
    // O foco só anda depois que a tela redesenha, um instante após o aviso a quem cuida da conversa.
    await waitFor(() => expect(screen.getByText(copy.sent)).toHaveFocus());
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

it.each(LOCALES)("um número de Social Security no motivo não sai do navegador (%s)", async (locale) => {
  const copy = MESSAGES[locale];
  const onChange = show(locale, { country: "US" }, 300, false, "US");
  fireEvent.click(button(copy.credit.review.open));
  const field = screen.getByRole("textbox", { name: copy.credit.review.reason });
  const written = "My SSN is 000-12-3456, please check again.";
  fireEvent.change(field, { target: { value: written } });
  fireEvent.click(button(copy.credit.review.send));

  expect(await screen.findByRole("alert")).toHaveTextContent(copy.errors.ssn_in_text);
  expect(field).toHaveValue(written);
  expect(field).toBeInvalid();
  expect(field).toHaveAccessibleDescription(copy.errors.ssn_in_text);
  expect(requestReview).not.toHaveBeenCalled();

  requestReview.mockResolvedValue(decision({ outcome: "pending_review" }));
  fireEvent.change(field, { target: { value: "Please check again." } });
  fireEvent.click(button(copy.credit.review.send));
  await waitFor(() => expect(onChange).toHaveBeenCalled());
});

describe("quando pedir revisão não dá certo", () => {
  const { review } = MESSAGES["pt-BR"].credit;
  const ask = (error: HttpError) => {
    requestReview.mockRejectedValueOnce(error);
    show("pt-BR");
    fireEvent.click(button(review.open));
    fireEvent.click(button(review.send));
    return screen.findByRole("alert");
  };

  it("409: vale a explicação do servidor", async () => {
    const detail = { code: "already_decided", message: "Este pedido já foi decidido." };
    expect(await ask(new HttpError("http", 409, detail))).toHaveTextContent(detail.message);
  });

  it("429: não fala em mensagens, porque o cliente não mandou nenhuma", async () => {
    const alert = await ask(new HttpError("http", 429, undefined, 20));
    expect(alert).toHaveTextContent(/Muitas tentativas.*20 segundos/);
    expect(alert).not.toHaveTextContent(/mensage/);
  });

  it("o aviso é trazido para a tela, porque em um celular baixo nascia atrás do campo", async () => {
    const reveal = vi.spyOn(Element.prototype, "scrollIntoView");
    const alert = await ask(new HttpError("http", 404, "Not Found"));
    await waitFor(() => expect(reveal.mock.contexts).toContain(alert));
    reveal.mockRestore();
  });
});

it("o aviso de envio é trazido para a tela, porque o Safari não segura a rolagem", async () => {
  requestReview.mockResolvedValue(decision({ outcome: "pending_review", can_request_review: false }));
  const reveal = vi.spyOn(Element.prototype, "scrollIntoView");
  const { review } = MESSAGES["pt-BR"].credit;
  show("pt-BR");
  fireEvent.click(button(review.open));
  fireEvent.click(button(review.send));
  const sent = await screen.findByText(review.sent);
  await waitFor(() => expect(reveal.mock.contexts).toContain(sent));
  reveal.mockRestore();
});

it("depois que alguém decide, o aviso de que falta decidir sai da tela", async () => {
  const waiting = decision({ outcome: "pending_review", can_request_review: false });
  requestReview.mockResolvedValue(waiting);
  const { review } = MESSAGES["pt-BR"].credit;
  show("pt-BR");
  fireEvent.click(button(review.open));
  fireEvent.click(button(review.send));
  expect(await screen.findByText(review.sent)).toBeInTheDocument();
  fireEvent.click(screen.getByTestId("analyst"));
  expect(screen.queryByText(review.sent)).toBeNull();
});

describe("quais botões aparecem", () => {
  const { review, simulator, decision: receipt } = MESSAGES["pt-BR"].credit;
  const names = () => within(screen.getByRole("article"))
      .queryAllByRole("button")
      .map((found) => found.textContent);

  it("com um pedido já em análise, não oferece outra que o servidor recusaria", () => {
    show("pt-BR", {}, 500, true);
    expect(names()).toContain(simulator.open);
    expect(names()).not.toContain(review.open);
  });

  it("só pede revisão quando o servidor diz que dá", () => {
    show("pt-BR", { can_request_review: false });
    expect(names()).toContain(simulator.open);
    expect(names()).not.toContain(review.open);
  });

  it("em modo de leitura não há botão de cliente", () => {
    renderIn("pt-BR", <DecisionCard decision={decision()} readOnly />);
    expect(names()).toEqual([receipt.about_policy, receipt.copy]);
  });

  it("uma redução de limite não tem o que simular", () => {
    show("pt-BR", { kind: "limit_decrease", can_request_review: false });
    expect(names()).toEqual([receipt.about_policy, receipt.copy]);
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
    fireEvent.blur(field);
    expect(field).toHaveAccessibleDescription(copy.not_a_number);
  });

  it("para editar, o valor perde o separador de milhar: apagar um dígito não o divide por mil", async () => {
    show(locale);
    await open();
    const field = screen.getByRole("textbox", { name: copy.amount });
    expect(field).toHaveValue(locale === "en" ? "15,000" : "15.000");
    fireEvent.focus(field);
    expect(field).toHaveValue("15000");
    fireEvent.change(field, { target: { value: "1500" } });
    fireEvent.blur(field);
    expect(field).toHaveValue(locale === "en" ? "1,500" : "1.500");
    await waitFor(() => expect(lastRequest()).toEqual({ requested_limit: 1500 }));
  });

  it("uma renda que não é número avisa, em vez de simular renda zero", async () => {
    show(locale);
    await open();
    fireEvent.click(screen.getByRole("checkbox", { name: copy.with_interview }));
    const income = screen.getByRole("textbox", { name: copy.income });
    fireEvent.focus(income);
    fireEvent.change(income, { target: { value: "4 mil" } });
    expect(income).toHaveAccessibleDescription(copy.not_a_number);
    await waitFor(() => expect(lastRequest().profile?.renda_mensal).toBe(4000));
  });

  it("zero não é um pedido: sai da pergunta e da régua", async () => {
    show(locale);
    await open();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "0" } });
    await waitFor(() => expect(lastRequest()).toEqual({}));
    const requested = MESSAGES[locale].credit.bar.requested;
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryAllByText(requested, { selector: "dt" })).toEqual([]);
  });

  it("a régua mostra o limite de hoje, e não o da decisão antiga", async () => {
    show(locale, { limit_after: 500 }, 4500);
    await open();
    const dialog = screen.getByRole("dialog");
    const limit = within(dialog).getByText(MESSAGES[locale].credit.bar.limit, { selector: "dt" });
    expect(limit.nextElementSibling).toHaveTextContent(/4[.,]500/);
  });

  it("com a sessão terminada, tentar de novo não é oferecido", async () => {
    simulate.mockRejectedValueOnce(new HttpError("http", 401, "Entre de novo"));
    show(locale);
    fireEvent.click(button(copy.open));
    expect(await screen.findByRole("alert")).toHaveTextContent(MESSAGES[locale].errors.session_ended);
    expect(screen.queryByRole("button", { name: MESSAGES[locale].conversation.try_again })).toBeNull();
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
    fireEvent.click(button(MESSAGES[locale].sheet.close));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe.each(LOCALES)("simulador em uma conta americana (%s)", (locale) => {
  const copy = MESSAGES[locale].credit.simulator;
  const us = US_MESSAGES[locale].credit!.simulator!;

  it("não pergunta por dependentes, e tem os seis tipos de trabalho de lá", async () => {
    show(locale, { country: "US" }, 300, false, "US");
    fireEvent.click(button(copy.open));
    await screen.findByText(copy.outcome.denied);
    fireEvent.click(screen.getByRole("checkbox", { name: copy.with_interview }));

    expect(screen.queryByRole("group", { name: copy.dependents })).toBeNull();
    const work = within(screen.getByRole("group", { name: copy.employment }));
    expect(work.getAllByRole("radio")).toHaveLength(6);
    const partTime = MESSAGES[locale].chips.employment_part_time.label;
    fireEvent.click(work.getByRole("radio", { name: partTime }));
    await waitFor(() =>
      expect(simulate.mock.lastCall![1].profile).toEqual({
        renda_mensal: 4000,
        tipo_emprego: "PART_TIME",
        despesas: 1500,
        tem_dividas: false,
      })
    );
  });

  it("um valor escrito em reais é perguntado de novo, e não convertido", async () => {
    show(locale, { country: "US" }, 300, false, "US");
    fireEvent.click(button(copy.open));
    await screen.findByText(copy.outcome.denied);
    const asked = simulate.mock.calls.length;
    const field = screen.getByRole("textbox", { name: copy.amount });
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: "R$ 4.000" } });
    expect(field).toHaveAccessibleDescription(us.not_a_number);
    expect(simulate).toHaveBeenCalledTimes(asked);
  });
});
