import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import ptBR from "../../../messages/pt-BR.json";
import { parseChatResponse } from "@/lib/conversation/wire";
import type { ChatResponse, OrchestratorState } from "@/types/api";
import { chatResponse, proposal } from "@/test/builders";
import { chipsFor } from "./chips";

const MENU = ["consultar_limite", "solicitar_aumento", "cotacao_cambio", "atualizar_perfil"];

function keys(overrides: Partial<ChatResponse>, signupEnabled = false): string[] {
  const response = chatResponse({ authenticated: true, expects: null, ...overrides });
  return chipsFor(response, signupEnabled).map((chip) => chip.key);
}

describe("antes da identificação", () => {
  it("oferece criar uma conta só quando o cadastro está ligado", () => {
    const entry = { state: "collecting_cpf", authenticated: false } as const;
    expect(keys(entry, true)).toEqual(["create_account"]);
    expect(keys(entry, false)).toEqual([]);
  });

  it("não mostra o menu para quem ainda não se identificou", () => {
    const actions = { state: "authenticated", available_actions: MENU } as const;
    expect(keys({ ...actions, authenticated: false })).toEqual([]);
  });
});

describe("cadastro", () => {
  it.each<[OrchestratorState, string[]]>([
    ["signup_name", ["cancel"]],
    ["signup_birthdate", ["cancel"]],
    ["signup_cpf", ["generate_cpf", "cancel"]],
    ["signup_cep", ["skip", "cancel"]],
  ])("%s sempre tem saída", (state, expected) => {
    expect(keys({ state, authenticated: false })).toEqual(expected);
  });
});

describe("menu e ofertas", () => {
  const signedIn = { state: "authenticated", available_actions: MENU } as const;

  it("lista só as ações que o back-end declarou, e ignora as que não conhece", () => {
    const available_actions = ["consultar_limite", "cotacao_cambio", "acao_do_futuro"];
    expect(keys({ ...signedIn, available_actions })).toEqual([
      "consultar_limite",
      "cotacao_cambio",
    ]);
  });

  it.each<[string, Partial<ChatResponse>]>([
    ["há uma oferta em aberto", { pending_offer: { intent: "interview" } }],
    ["o servidor espera sim ou não", { expects: "yes_no" }],
  ])("sim e não ficam no lugar do menu quando %s", (_when, extra) => {
    expect(keys({ ...signedIn, ...extra })).toEqual(["yes", "no"]);
  });

  it("a pergunta repetida em inglês continua com sim e não", () => {
    // A frase exata que fazia os botões sumirem: a regra antiga procurava "deseja" no texto.
    const message =
      "I didn't quite get that. Would you like to request a limit increase? Please answer yes or no.";
    expect(keys({ ...signedIn, message, locale: "en", expects: "yes_no" })).toEqual(["yes", "no"]);
  });

  it("o texto da mensagem nunca cria botões", () => {
    const message = "Deseja solicitar aumento de limite? Responda sim ou não.";
    expect(keys({ ...signedIn, message })).toEqual(MENU);
  });
});

describe("dentro de um fluxo", () => {
  it.each<[OrchestratorState, ChatResponse["expects"], string[]]>([
    ["credit_increase_flow", "amount", ["limit_max", "limit_5k", "limit_10k", "limit_20k", "cancel"]],
    ["credit_increase_flow", "yes_no", ["yes", "no", "cancel"]],
    ["interview_debts", "yes_no", ["yes", "no", "cancel"]],
    ["interview_confirm", "yes_no", ["yes", "no", "cancel"]],
    // O cliente recusou o resumo e a pergunta agora é "o que está errado?".
    ["interview_confirm", "free_text", ["cancel"]],
    ["interview_income", "amount", ["cancel"]],
  ])("%s esperando %s", (state, expects, expected) => {
    expect(keys({ state, expects, available_actions: ["cancelar"] })).toEqual(expected);
  });

  it.each<[OrchestratorState, ChatResponse["expects"], string[]]>([
    [
      "interview_employment",
      "employment",
      ["full_time", "part_time", "self", "retired", "other_income", "none"].map((kind) => `employment_${kind}`),
    ],
    ["exchange_from", "currency", ["eur", "gbp", "mxn", "cad", "jpy"].map((code) => `currency_${code}`)],
    ["exchange_to", "currency", ["usd", "eur", "gbp", "mxn", "cad", "jpy"].map((code) => `currency_${code}`)],
    // O banco americano dá o ID: não há CPF para gerar.
    ["signup_cpf", "customer_id", ["cancel"]],
    ["signup_cep", "state", ["skip", "cancel"]],
  ])("nos Estados Unidos, %s esperando %s", (state, expects, expected) => {
    expect(keys({ state, expects, country: "US" })).toEqual(expected);
  });

  it("cancelar só aparece quando o back-end diz que há o que cancelar", () => {
    expect(keys({ state: "interview_debts", expects: "yes_no" })).toEqual(["yes", "no"]);
  });

  it("uma proposta em aberto se responde no card dela, e não em atalhos", () => {
    const proposed_action = proposal();
    expect(
      keys({ state: "authenticated", available_actions: MENU, expects: "yes_no", proposed_action })
    ).toEqual([]);
  });

  it("um back-end antigo, sem `expects`, ainda tem os botões certos", () => {
    const old = parseChatResponse({
      session_id: "S1",
      message: "Possui dívidas em aberto?",
      state: "interview_debts",
      authenticated: true,
      available_actions: ["cancelar"],
    });
    expect(chipsFor(old, false).map((chip) => chip.key)).toEqual(["yes", "no", "cancel"]);
  });
});

describe("a frase enviada", () => {
  it("em inglês, nenhum botão manda uma frase em português", () => {
    // Iguais nos dois idiomas por natureza: números, siglas de moeda e o MEI.
    const neutral = /^(\d+|[A-Z]{3})$/;
    const same = Object.entries(en.chips).filter(([key, chip]) => {
      const portuguese = ptBR.chips[key as keyof typeof ptBR.chips];
      return (
        typeof chip === "object" &&
        typeof portuguese === "object" &&
        chip.message === portuguese.message &&
        !neutral.test(chip.message)
      );
    });
    expect(same).toEqual([]);
  });
});
