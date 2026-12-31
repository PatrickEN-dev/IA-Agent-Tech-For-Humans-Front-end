import type { Country, DecisionOutcome, DemoPersona, Locale } from "@/types/api";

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

type Phrase = Record<Locale, string>;

export type SceneStep =
  /** Uma frase que o visitante manda com um clique. */
  | { kind: "message"; text: Phrase; expect: StepExpectation }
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
export const REVIEW_REQUEST: Record<Country, { amount: number; text: Phrase }> = {
  BR: {
    amount: 20_000,
    text: {
      "pt-BR": "quero aumentar meu limite para 20 mil",
      en: "I want to raise my limit to 20 thousand",
    },
  },
  US: {
    amount: 12_000,
    text: {
      "pt-BR": "quero aumentar meu limite para 12 mil dólares",
      en: "I want to raise my limit to $12,000",
    },
  },
};

/**
 * Os números do primeiro roteiro. A tela os mostra antes de o servidor acordar, e por isso não os pede a
 * ele: são o valor da frase e os do cliente que a manda.
 */
export const DENIAL_FIGURES: Record<
  Country,
  { requested: number; limit: number; ceiling: number }
> = {
  BR: { requested: 15_000, limit: 500, ceiling: 1_000 },
  US: { requested: 5_000, limit: 300, ceiling: 500 },
};

/** Tudo que muda de um país para o outro. Os passos e o que cada um prova são os mesmos. */
interface Cast {
  names: Record<SceneId, string>;
  /** Muito acima do teto de quem pede. */
  tooMuch: Phrase;
  review: Phrase;
  /** A moeda de que um cliente deste país perguntaria. */
  exchange: Phrase;
}

const scripts = ({ names, tooMuch, review, exchange }: Cast): Record<SceneId, Scenario> => ({
  denial: {
    persona: { goal_code: "denied", first_name: names.denial },
    steps: [
      { kind: "message", text: tooMuch, expect: { decision_outcome: "denied" } },
      {
        kind: "message",
        text: { "pt-BR": "por que foi negado?", en: "why was it denied?" },
        expect: { state: "authenticated" },
      },
    ],
  },
  review: {
    persona: { goal_code: "review", first_name: names.review },
    steps: [
      { kind: "message", text: review, expect: { proposed_action: "limit_increase" } },
      { kind: "confirm", expect: { decision_outcome: "pending_review" } },
      { kind: "visit", path: "/review" },
    ],
  },
  cost: {
    persona: { goal_code: "approved", first_name: names.cost },
    steps: [
      {
        kind: "message",
        text: { "pt-BR": "qual é o meu limite?", en: "what is my limit?" },
        expect: { state: "authenticated" },
      },
      { kind: "message", text: exchange, expect: { state: "authenticated" } },
      {
        kind: "message",
        text: { "pt-BR": "obrigado", en: "thank you" },
        expect: { state: "authenticated" },
      },
    ],
  },
});

export const SCENARIOS: Record<Country, Record<SceneId, Scenario>> = {
  BR: scripts({
    names: { denial: "Maria", review: "Fernanda", cost: "Camila" },
    tooMuch: {
      "pt-BR": "quero aumentar meu limite para 15 mil",
      en: "I want to raise my limit to 15 thousand",
    },
    review: REVIEW_REQUEST.BR.text,
    exchange: { "pt-BR": "quanto está o dólar hoje?", en: "how much is the dollar today?" },
  }),
  US: scripts({
    names: { denial: "Denise", review: "Grace", cost: "Luis" },
    tooMuch: {
      "pt-BR": "quero aumentar meu limite para 5 mil dólares",
      en: "I want to raise my limit to $5,000",
    },
    review: REVIEW_REQUEST.US.text,
    exchange: { "pt-BR": "quanto está o euro hoje?", en: "how much is the euro today?" },
  }),
};

export function isSceneId(value: unknown): value is SceneId {
  return SCENE_IDS.some((id) => id === value);
}

/**
 * O cliente de demonstração de um roteiro, ou `undefined` se este back-end não o tem.
 *
 * A lista já é a do país escolhido. O nome só é preciso em um back-end antigo, que só tem os
 * clientes brasileiros.
 */
export function personaFor(id: SceneId, personas: DemoPersona[]): DemoPersona | undefined {
  const { goal_code, first_name } = SCENARIOS.BR[id].persona;
  return (
    personas.find((persona) => persona.goal_code === goal_code) ??
    personas.find((persona) => persona.primeiro_nome === first_name)
  );
}
