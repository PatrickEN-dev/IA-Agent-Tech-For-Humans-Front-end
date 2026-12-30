import { describe, expect, it } from "vitest";
import { decision } from "@/test/builders";
import { parseDecision, parseProposedAction } from "./parse";

describe("parseDecision", () => {
  it("uma decisão do contrato passa inteira", () => {
    expect(parseDecision(decision())).toEqual(decision());
  });

  it("listas e campos opcionais ausentes viram vazios, e não uma tela quebrada", () => {
    const { reasons, factors, counterfactuals, review_limit, can_request_review, ...rest } =
      decision();
    void [reasons, factors, counterfactuals, review_limit, can_request_review];
    expect(parseDecision(rest)).toMatchObject({
      reasons: [],
      factors: [],
      counterfactuals: [],
      review_limit: null,
      can_request_review: false,
    });
  });

  it.each([
    ["sem protocolo", { protocol: "" }],
    ["resultado desconhecido", { outcome: "maybe" }],
    ["tipo desconhecido", { kind: "loan" }],
    ["teto que não é número", { ceiling: "1000" }],
    ["limite infinito", { limit_after: Infinity }],
  ])("%s: sem card, em vez de um comprovante errado", (_name, broken) => {
    expect(parseDecision({ ...decision(), ...broken })).toBeNull();
  });

  it("uma mudança que não diz se é alcançável não é oferecida como caminho", () => {
    const counterfactuals = [{ code: "X", text: "Outra coisa" }];
    expect(parseDecision({ ...decision(), counterfactuals })!.counterfactuals).toEqual([
      { code: "X", text: "Outra coisa", reachable: false },
    ]);
  });
});

describe("parseProposedAction", () => {
  const action = {
    id: "a1",
    type: "limit_increase",
    current: 3000,
    proposed: 4500,
    expected_outcome: "approved",
    expires_at: "2026-12-30T12:10:00Z",
    origin: "chat",
  };

  it("uma proposta do contrato passa inteira", () => {
    expect(parseProposedAction(action)).toEqual(action);
  });

  it.each([
    ["sem id", { id: "" }],
    ["tipo desconhecido", { type: "card_block" }],
    ["sem o valor proposto", { proposed: undefined }],
    ["valor em texto", { proposed: "4500.00" }],
  ])("%s: sem card, e a pergunta continua no texto", (_name, broken) => {
    expect(parseProposedAction({ ...action, ...broken })).toBeNull();
  });

  it("o que não se conhece fica de fora, em vez de virar uma chave na tela", () => {
    const partial = { ...action, current: undefined, expected_outcome: "maybe", expires_at: null };
    expect(parseProposedAction(partial)).toMatchObject({
      current: null,
      expected_outcome: null,
      expires_at: "",
    });
  });

  it("uma atualização de perfil não tem valores", () => {
    const profile = { ...action, type: "profile_update", current: null, proposed: null };
    expect(parseProposedAction(profile)).toMatchObject({ type: "profile_update", proposed: null });
  });
});
