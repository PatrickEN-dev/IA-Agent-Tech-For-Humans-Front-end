import { describe, expect, it } from "vitest";
import type { OrchestratorState } from "@/types/api";
import { getFlowStep } from "./FlowProgress";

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
