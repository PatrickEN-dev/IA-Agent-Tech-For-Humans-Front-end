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
    ["interview_income", 1, 6],
    // Faltavam na tabela: a barra sumia justo na conferência e durante o cadastro.
    ["interview_confirm", 6, 6],
    ["exchange_to", 2, 2],
    // O painel dizia "Início" enquanto perguntava o valor da redução.
    ["credit_flow", 1, 1],
  ])("%s é a %d de %d", (state, index, total) => {
    expect(getFlowStep(state)).toMatchObject({ index, total });
  });

  it("fora de um fluxo não há barra", () => {
    expect(getFlowStep("authenticated")).toBeNull();
  });
});

describe.each(LOCALES)("barra de progresso (%s)", (locale: Locale) => {
  it("tem nome e valor que o leitor de tela consegue ler", () => {
    renderIn(locale, <FlowProgress state="interview_confirm" />);
    const bar = screen.getByRole("progressbar", {
      name: locale === "en" ? "Financial profile" : "Perfil financeiro",
    });
    expect(bar).toHaveAttribute(
      "aria-valuetext",
      locale === "en" ? "Review, step 6 of 6" : "Conferência, etapa 6 de 6"
    );
  });
});
