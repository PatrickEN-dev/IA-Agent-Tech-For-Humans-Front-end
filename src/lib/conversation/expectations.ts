import type { DateOrder, Expects, OrchestratorState } from "@/types/api";

/** Chave do texto de ajuda do campo: mais específica que `expects` ("renda", e não só "valor"). */
export type PromptKey =
  | Expects
  | "date_mdy"
  | "limit"
  | "income"
  | "expenses"
  | "dependents"
  | "currency_to"
  | "signup_cpf"
  | "signup_cep";

/**
 * A pergunta que cada estado faz ao cliente.
 *
 * Serve a dois propósitos: escolher um texto de ajuda mais preciso, e deduzir `expects` quando
 * o back-end é antigo e ainda não manda o campo. A dedução vem do estado, nunca do texto da
 * mensagem: a regra que lia o português da resposta parou de funcionar assim que ela veio em
 * inglês.
 */
const STATE_QUESTIONS: Partial<Record<OrchestratorState, { expects: Expects; prompt: PromptKey }>> = {
  welcome: { expects: "cpf", prompt: "cpf" },
  collecting_cpf: { expects: "cpf", prompt: "cpf" },
  collecting_birthdate: { expects: "date", prompt: "date" },
  credit_increase_flow: { expects: "amount", prompt: "limit" },
  interview_income: { expects: "amount", prompt: "income" },
  interview_employment: { expects: "employment", prompt: "employment" },
  interview_expenses: { expects: "amount", prompt: "expenses" },
  interview_dependents: { expects: "integer", prompt: "dependents" },
  interview_debts: { expects: "yes_no", prompt: "yes_no" },
  interview_confirm: { expects: "yes_no", prompt: "yes_no" },
  exchange_from: { expects: "currency", prompt: "currency" },
  exchange_to: { expects: "currency", prompt: "currency_to" },
  signup_name: { expects: "name", prompt: "name" },
  signup_birthdate: { expects: "date", prompt: "date" },
  signup_cpf: { expects: "cpf", prompt: "signup_cpf" },
  signup_cep: { expects: "cep", prompt: "signup_cep" },
};

export function expectsFromState(state: OrchestratorState): Expects | null {
  return STATE_QUESTIONS[state]?.expects ?? null;
}

/**
 * O texto de ajuda do campo. Se o servidor espera algo diferente do habitual, ele manda.
 *
 * A ordem da data é a da pergunta que ele fez, e não a do idioma da tela: "05/04/1990" mudaria de dia
 * se alguém trocasse de idioma entre a pergunta e a resposta.
 */
export function promptFor(
  state: OrchestratorState,
  expects: Expects | null,
  dateOrder?: DateOrder
): PromptKey {
  if (expects === "date" && dateOrder === "mdy") return "date_mdy";
  const question = STATE_QUESTIONS[state];
  if (question && question.expects === expects) return question.prompt;
  return expects ?? "free_text";
}
