import { describe, expect, it } from "vitest";
import { decision } from "@/test/builders";
import { parseDecision } from "./parse";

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
