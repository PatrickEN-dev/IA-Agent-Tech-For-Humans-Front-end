import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LOCALES, renderIn } from "@/test/render";
import type { Locale, OrchestratorState } from "@/types/api";
import { FlowProgress, getFlowStep } from "./FlowProgress";

afterEach(cleanup);

describe("etapas", () => {
  it.each<[OrchestratorState, number, number]>([
    ["collecting_cpf", 1, 2],
    ["collecting_birthdate", 2, 2],
    ["signup_name", 1, 4],
    ["signup_cep", 4, 4],
    ["interview_income", 1, 5],
    // Faltavam na tabela: a barra sumia justo na conferência e durante o cadastro.
    ["interview_confirm", 5, 5],
    ["exchange_to", 2, 2],
    // O painel dizia "Início" enquanto perguntava o valor da redução.
    ["credit_flow", 1, 1],
  ])("%s é a %d de %d", (state, index, total) => {
    expect(getFlowStep(state)).toMatchObject({ index, total });
  });

  it.each<[OrchestratorState, number, number]>([
    // Ninguém pergunta por dependentes, e o ID do cliente é o banco que dá.
    ["interview_debts", 4, 4],
    ["interview_confirm", 4, 4],
    ["signup_cep", 3, 3],
    ["collecting_cpf", 1, 2],
  ])("nos Estados Unidos, %s é a %d de %d", (state, index, total) => {
    expect(getFlowStep(state, "US")).toMatchObject({ index, total });
  });

  it("fora de um fluxo não há barra", () => {
    expect(getFlowStep("authenticated")).toBeNull();
  });
});

describe.each(LOCALES)("barra de progresso (%s)", (locale: Locale) => {
  it("a conferência aparece sem número, porque não é uma pergunta", () => {
    renderIn(locale, <FlowProgress state="interview_confirm" />);
    const review = locale === "en" ? "Review" : "Conferência";
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", review);
    expect(screen.getByText(review)).toBeInTheDocument();
  });

  it("tem nome e valor que o leitor de tela consegue ler", () => {
    renderIn(locale, <FlowProgress state="interview_debts" />);
    const bar = screen.getByRole("progressbar", {
      name: locale === "en" ? "Financial profile" : "Perfil financeiro",
    });
    expect(bar).toHaveAttribute(
      "aria-valuetext",
      locale === "en" ? "Debts, step 5 of 5" : "Dívidas, etapa 5 de 5"
    );
  });
});
