import type { DecisionOutcome, DemoPersona, Locale } from "@/types/api";

/**
 * Os roteiros da tela inicial.
 *
 * São dados, e não código, porque dois lados os usam: a interface manda estas frases, e o CI do
 * back-end repete cada sequência contra a API de verdade para saber se ela ainda termina como
 * o cartão promete. A cópia que ele lê é docs/scenarios.json (ver scenarios.test.ts).
 *
 * Toda frase diz a ação que pede. "Quero 20 mil" logo depois do login devolve o menu, e o
 * roteiro pararia na primeira mensagem.
 */

/** O que o back-end precisa responder para o passo ter dado certo. Só o CI dele usa. */
export interface StepExpectation {
  proposed_action?: "limit_increase";
  decision_outcome?: DecisionOutcome;
  state?: "authenticated";
}

export type SceneStep =
  /** Uma frase que o visitante manda com um clique. */
  | { kind: "message"; text: Record<Locale, string>; expect: StepExpectation }
  /** O visitante confirma a ação proposta, nos mesmos botões de qualquer cliente. */
  | { kind: "confirm"; expect: StepExpectation }
  /** Outra tela do site. */
  | { kind: "visit"; path: "/review" };

export interface Scenario {
  /** Quem entra. O nome serve a um back-end que ainda não manda `goal_code`. */
  persona: { goal_code: NonNullable<DemoPersona["goal_code"]>; first_name: string };
  steps: readonly SceneStep[];
}

export const SCENE_IDS = ["denial", "review", "cost"] as const;
export type SceneId = (typeof SCENE_IDS)[number];

/** O pedido que vai para uma pessoa. A fila vazia da mesa de crédito também o oferece. */
export const REVIEW_REQUEST: Record<Locale, string> = {
  "pt-BR": "quero aumentar meu limite para 20 mil",
  en: "I want to raise my limit to 20 thousand",
};

export const SCENARIOS: Record<SceneId, Scenario> = {
  denial: {
    persona: { goal_code: "denied", first_name: "Maria" },
    steps: [
      {
        kind: "message",
        text: {
          "pt-BR": "quero aumentar meu limite para 15 mil",
          en: "I want to raise my limit to 15 thousand",
        },
        expect: { decision_outcome: "denied" },
      },
      {
        kind: "message",
        text: { "pt-BR": "por que foi negado?", en: "why was it denied?" },
        expect: { state: "authenticated" },
      },
    ],
  },
  review: {
    persona: { goal_code: "review", first_name: "Fernanda" },
    steps: [
      {
        kind: "message",
        text: REVIEW_REQUEST,
        expect: { proposed_action: "limit_increase" },
      },
      { kind: "confirm", expect: { decision_outcome: "pending_review" } },
      { kind: "visit", path: "/review" },
    ],
  },
  cost: {
    persona: { goal_code: "approved", first_name: "Camila" },
    steps: [
      {
        kind: "message",
        text: { "pt-BR": "qual é o meu limite?", en: "what is my limit?" },
        expect: { state: "authenticated" },
      },
      {
        kind: "message",
        text: { "pt-BR": "quanto está o dólar hoje?", en: "how much is the dollar today?" },
        expect: { state: "authenticated" },
      },
      {
        kind: "message",
        text: { "pt-BR": "obrigado", en: "thank you" },
        expect: { state: "authenticated" },
      },
    ],
  },
};

export function isSceneId(value: unknown): value is SceneId {
  return SCENE_IDS.some((id) => id === value);
}

/** O cliente de demonstração de um roteiro, ou `undefined` se este back-end não o tem. */
export function personaFor(id: SceneId, personas: DemoPersona[]): DemoPersona | undefined {
  const { goal_code, first_name } = SCENARIOS[id].persona;
  return (
    personas.find((persona) => persona.goal_code === goal_code) ??
    personas.find((persona) => persona.primeiro_nome === first_name)
  );
}
