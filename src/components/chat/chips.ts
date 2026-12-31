import type { Messages } from "next-intl";
import { CANCEL_ACTION } from "@/lib/conversation/selectors";
import type { SessionView } from "@/lib/conversation/state";
import { COUNTRIES } from "@/lib/country/table";
import type { Country, Expects, OrchestratorState } from "@/types/api";

type ChipMessages = Messages["chips"];

/** Entradas do catálogo que têm rótulo e frase: as que podem virar botão. */
export type ChipKey = {
  [Key in keyof ChipMessages]: ChipMessages[Key] extends { label: string; message: string }
    ? Key
    : never;
}[keyof ChipMessages];

export interface Chip {
  key: ChipKey;
  /** Saídas e recusas: visíveis, mas sem competir com a resposta principal. */
  subtle?: boolean;
}

/** Serviços do menu, com os ids que o back-end usa em `available_actions`. */
export const SERVICES = [
  "consultar_limite",
  "solicitar_aumento",
  "cotacao_cambio",
  "atualizar_perfil",
] as const satisfies readonly ChipKey[];

const chips = (...keys: ChipKey[]): Chip[] => keys.map((key) => ({ key }));

const CANCEL: Chip = { key: "cancel", subtle: true };

/** Atalhos que dependem da pergunta exata, e não só do tipo de resposta. */
const byState = (country: Country): Partial<Record<OrchestratorState, Chip[]>> => ({
  // Os valores prontos podem ser todos recusados, ou todos já cobertos. O máximo serve a qualquer um.
  credit_increase_flow: chips("limit_max", "limit_5k", "limit_10k", "limit_20k"),
  interview_dependents: chips("dependents_0", "dependents_1", "dependents_2", "dependents_3"),
  exchange_to: chips(COUNTRIES[country].home, ...COUNTRIES[country].foreign),
  // Dentro do cadastro, as duas respostas que o visitante não adivinha. O banco americano já dá o ID.
  signup_cpf: country === "BR" ? chips("generate_cpf") : [],
  signup_cep: [{ key: "skip", subtle: true }],
});

const byExpects = (country: Country): Partial<Record<Expects, Chip[]>> => ({
  yes_no: chips("yes", "no"),
  currency: chips(...COUNTRIES[country].foreign),
  employment: chips(...COUNTRIES[country].employment.map(({ text }) => text)),
});

const SIGNUP_STATES: OrchestratorState[] = [
  "signup_name",
  "signup_birthdate",
  "signup_cpf",
  "signup_cep",
];

/** O que o estado costuma perguntar vale enquanto o servidor não disser que espera outra coisa. */
function repliesFor({ state, expects, country = "BR" }: SessionView): Chip[] {
  const forState = byState(country)[state];
  if (forState && expects !== "yes_no") return forState;
  return (expects && byExpects(country)[expects]) ?? [];
}

/**
 * As respostas sugeridas para o ponto em que a conversa está.
 *
 * Tudo sai de campos do contrato (`state`, `expects`, `pending_offer`, `proposed_action`,
 * `available_actions`). Nenhuma regra lê o texto da mensagem, então os botões são os mesmos nos
 * dois idiomas.
 */
export function chipsFor(session: SessionView, signupEnabled: boolean): Chip[] {
  // A pergunta e as respostas dela estão no ConfirmCard. Um "Sim" aqui embaixo seria um segundo
  // caminho para a mesma confirmação.
  if (session.proposed_action) return [];

  if (session.state === "welcome" || session.state === "collecting_cpf") {
    return signupEnabled ? chips("create_account") : [];
  }

  if (session.state === "authenticated") {
    if (!session.authenticated) return [];
    // Com uma pergunta aberta só entram as respostas dela, na linha do campo. Os serviços continuam no
    // painel ao lado e no menu do celular.
    const asksYesOrNo = session.expects === "yes_no" || session.pending_offer !== null;
    if (asksYesOrNo) return chips("yes", "no");
    return chips(...SERVICES.filter((service) => session.available_actions.includes(service)));
  }

  const canCancel =
    SIGNUP_STATES.includes(session.state) || session.available_actions.includes(CANCEL_ACTION);
  return canCancel ? [...repliesFor(session), CANCEL] : repliesFor(session);
}
