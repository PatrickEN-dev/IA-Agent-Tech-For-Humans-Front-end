import { describe, expect, it } from "vitest";
import { persona } from "@/test/builders";
import type { Country } from "@/types/api";
import {
  isSceneId,
  personaFor,
  REVIEW_REQUEST,
  SCENARIOS,
  SCENE_IDS,
} from "./scenarios";

describe("roteiros", () => {
  // `npx vitest run src/lib/scenarios.test.ts -u` regrava o arquivo. No CI ele nunca é escrito.
  it("docs/scenarios.json, que o CI do back-end repete, está em dia", async () => {
    const of = (country: Country) => SCENE_IDS.map((id) => ({ id, ...SCENARIOS[country][id] }));
    // Duas listas, e não um campo a mais em cada roteiro: quem já lia `scenarios` não muda nada.
    const lists = { version: 1, scenarios: of("BR"), scenarios_us: of("US") };
    const document = JSON.stringify(lists, null, 2) + "\n";
    await expect(document).toMatchFileSnapshot("../../docs/scenarios.json");
  });

  it("acham o cliente pelo objetivo, e pelo nome em um back-end antigo", () => {
    const maria = persona({ id: "1", primeiro_nome: "Maria", goal_code: undefined });
    const ana = persona({ id: "2", primeiro_nome: "Ana", goal_code: "denied" });
    expect(personaFor("denial", [maria, ana])?.id).toBe("2");
    expect(personaFor("denial", [maria])?.id).toBe("1");
    expect(personaFor("review", [maria, ana])).toBeUndefined();
  });

  it("os americanos falam de dólares, e cada um acha o cliente do país dele", () => {
    const said = JSON.stringify(SCENARIOS.US);
    expect(said).not.toMatch(/R\$|rea(l|is)\b|Maria|Fernanda|Camila/);

    const denise = persona({ id: "3", primeiro_nome: "Denise", goal_code: "denied", country: "US" });
    expect(personaFor("denial", [denise])).toBe(denise);
    expect(SCENARIOS.US.denial.persona.first_name).toBe("Denise");
  });

  it("o valor que a mesa de crédito anuncia é o que a frase pede", () => {
    expect(REVIEW_REQUEST.BR).toEqual({
      amount: 20_000,
      text: { en: expect.stringContaining("20 thousand"), "pt-BR": expect.stringContaining("20 mil") },
    });
    expect(REVIEW_REQUEST.US).toEqual({
      amount: 12_000,
      text: { en: expect.stringContaining("$12,000"), "pt-BR": expect.stringContaining("12 mil") },
    });
  });

  it("um endereço com roteiro desconhecido não vale", () => {
    expect(isSceneId("denial")).toBe(true);
    expect(["guard", "toString", "", null].filter(isSceneId)).toEqual([]);
  });
});
