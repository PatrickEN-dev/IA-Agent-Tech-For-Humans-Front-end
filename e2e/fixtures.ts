import { test as base, type Page, type Route } from "@playwright/test";
import en from "../messages/en.json";
import ptBR from "../messages/pt-BR.json";
import type {
  ChatResponse,
  DemoPersona,
  DemoPersonasResponse,
  Locale,
  SessionSnapshot,
} from "../src/types/api";

/**
 * API simulada, com os tipos do contrato: se um campo mudar em src/types/api.ts e a resposta
 * daqui não acompanhar, o teste nem compila.
 *
 * As frases do assistente são as dos catálogos do back-end, nos dois idiomas.
 */

const MENU = ["consultar_limite", "solicitar_aumento", "cotacao_cambio", "atualizar_perfil"];

const REPLIES = {
  "pt-BR": {
    welcome: "Olá! Bem-vindo ao Banco Ágil!\n\nQual é o seu CPF?",
    signedIn: "Você entrou como Maria Helena Santos (cliente de demonstração).\nScore 315 · limite R$ 500,00",
    limit:
      "Limite atual: R$ 500,00\nScore: 315\nTeto do score: R$ 1.000,00\n\nGostaria de solicitar um aumento de limite?",
    goodbye: "Obrigado por usar o Banco Ágil, Maria! Até logo.",
    notice: "Ambiente de demonstração com dados fictícios. Não use seu CPF real.",
  },
  en: {
    welcome: "Hello! Welcome to Banco Ágil!\n\nWhat is your CPF (Brazilian tax ID)?",
    signedIn: "You're signed in as Maria Helena Santos (demo customer).\nScore 315 · limit R$ 500.00",
    limit:
      "Current limit: R$ 500.00\nScore: 315\nScore ceiling: R$ 1,000.00\n\nWould you like to request a limit increase?",
    goodbye: "Thank you for using Banco Ágil, Maria! See you soon.",
    notice: "Demo environment with made-up data. Don't use your real CPF.",
  },
} satisfies Record<Locale, Record<string, string>>;

type Goal = DemoPersona["goal_code"];
const PEOPLE: [name: string, score: number, limit: number, ceiling: number, goal: Goal][] = [
  ["Maria Helena Santos", 315, 500, 1000, "denied"],
  ["Camila Oliveira Ramos", 550, 3000, 5000, "approved"],
  ["Fernanda Rodrigues Silva", 720, 8000, 15000, "review"],
  ["Patricia Souza Nascimento", 920, 50000, 50000, "at_ceiling"],
];

export class MockApi {
  readonly replies: (typeof REPLIES)[Locale];
  /** Toda chamada feita à API, na ordem. */
  readonly calls: { path: string; headers: Record<string, string>; body: Record<string, unknown> }[] =
    [];

  constructor(
    private readonly page: Page,
    readonly locale: Locale
  ) {
    this.replies = REPLIES[locale];
  }

  response(overrides: Partial<ChatResponse> = {}): ChatResponse {
    return {
      session_id: "sessao-de-teste",
      message_id: null,
      message: this.replies.welcome,
      state: "collecting_cpf",
      authenticated: false,
      locale: this.locale,
      user_name: null,
      current_agent: "triage",
      available_actions: ["autenticar"],
      expects: "cpf",
      pending_offer: null,
      proposed_action: null,
      revision: 0,
      account: null,
      decision: null,
      insight: null,
      trace: null,
      ...overrides,
    };
  }

  /** Resposta a um cliente já identificado, no menu. */
  signedIn(overrides: Partial<ChatResponse> = {}): ChatResponse {
    return this.response({
      session_id: "sessao-de-maria",
      message: this.replies.signedIn,
      state: "authenticated",
      authenticated: true,
      user_name: "Maria",
      available_actions: MENU,
      expects: null,
      ...overrides,
    });
  }

  limit(overrides: Partial<ChatResponse> = {}): ChatResponse {
    return this.signedIn({
      message: this.replies.limit,
      current_agent: "credit",
      expects: "yes_no",
      pending_offer: { intent: "request_increase" },
      ...overrides,
    });
  }

  snapshot(messages: SessionSnapshot["messages"], overrides: Partial<SessionSnapshot> = {}) {
    const { session_id, state, authenticated, locale, user_name, current_agent } = this.signedIn();
    return {
      session_id,
      state,
      authenticated,
      locale,
      user_name,
      current_agent,
      available_actions: MENU,
      expects: null,
      pending_offer: null,
      proposed_action: null,
      revision: 0,
      account: null,
      messages,
      ...overrides,
    } satisfies SessionSnapshot;
  }

  personas(): DemoPersonasResponse {
    return {
      demo_mode: true,
      signup_enabled: true,
      aviso: this.replies.notice,
      personas: PEOPLE.map(([nome, score, limite_atual, max_limit_for_score, goal_code], index) => ({
        id: `persona-${index}`,
        nome,
        primeiro_nome: nome.split(" ")[0],
        cpf: "52998224725",
        cpf_formatado: "529.982.247-25",
        data_nascimento: "1990-05-15",
        score,
        limite_atual,
        max_limit_for_score,
        perfil: `Score ${score}`,
        goal_code,
      })),
    };
  }

  /** Define o que um endereço responde. A última definição vale. */
  async on(path: string, respond: (route: Route) => unknown): Promise<void> {
    await this.page.route(`**/api/${path}`, async (route) => {
      const request = route.request();
      this.calls.push({
        path,
        headers: request.headers(),
        body: (request.postDataJSON() as Record<string, unknown> | null) ?? {},
      });
      await respond(route);
    });
  }

  reply(path: string, body: unknown, status = 200): Promise<void> {
    return this.on(path, (route) => route.fulfill({ status, json: body }));
  }

  callsTo(path: string) {
    return this.calls.filter((call) => call.path === path);
  }

  async start(): Promise<void> {
    await this.reply("unified/session", { detail: "Session not found" }, 404);
    await this.reply("demo/personas", this.personas());
    await this.reply("unified/init", this.response());
    await this.reply("unified/demo-login", this.signedIn());
    await this.reply("unified/chat", this.limit());
    await this.reply("agent-access", { detail: "Not Found" }, 404);
    await this.reply("review/cases", { items: [] });
  }
}

interface Fixtures {
  api: MockApi;
  /** Catálogo do idioma do teste: o texto esperado é o mesmo que o app usa. */
  copy: typeof ptBR;
  /** Endereço da página inicial no idioma do teste. */
  home: "/pt" | "/en";
}

export const test = base.extend<Fixtures>({
  // `auto`: a API é simulada mesmo no teste que não a menciona, e nada escapa para a rede.
  api: [
    async ({ page, locale }, provide) => {
      const api = new MockApi(page, locale === "en-US" ? "en" : "pt-BR");
      await api.start();
      await provide(api);
    },
    { auto: true },
  ],
  copy: async ({ locale }, provide) => provide(locale === "en-US" ? en : ptBR),
  home: async ({ locale }, provide) => provide(locale === "en-US" ? "/en" : "/pt"),
});

export { expect } from "@playwright/test";

/** Promessa que o teste resolve quando quiser, para segurar uma resposta no ar. */
export function gate() {
  let open = () => {};
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { opened, open };
}
