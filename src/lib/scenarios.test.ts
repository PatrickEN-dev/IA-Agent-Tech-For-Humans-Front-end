import { describe, expect, it } from "vitest";
import { persona } from "@/test/builders";
import { isSceneId, personaFor, SCENARIOS, SCENE_IDS } from "./scenarios";

describe("roteiros", () => {
  // `npx vitest run src/lib/scenarios.test.ts -u` regrava o arquivo. No CI ele nunca é escrito.
  it("docs/scenarios.json, que o CI do back-end repete, está em dia", async () => {
    const scenarios = SCENE_IDS.map((id) => ({ id, ...SCENARIOS[id] }));
    const document = JSON.stringify({ version: 1, scenarios }, null, 2) + "\n";
    await expect(document).toMatchFileSnapshot("../../docs/scenarios.json");
  });

  it("acham o cliente pelo objetivo, e pelo nome em um back-end antigo", () => {
    const maria = persona({ id: "1", primeiro_nome: "Maria", goal_code: undefined });
    const ana = persona({ id: "2", primeiro_nome: "Ana", goal_code: "denied" });
    expect(personaFor("denial", [maria, ana])?.id).toBe("2");
    expect(personaFor("denial", [maria])?.id).toBe("1");
    expect(personaFor("review", [maria, ana])).toBeUndefined();
  });

  it("um endereço com roteiro desconhecido não vale", () => {
    expect(isSceneId("denial")).toBe(true);
    expect(["guard", "toString", "", null].filter(isSceneId)).toEqual([]);
  });
});
