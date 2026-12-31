import { test as base, type Page, type Route } from "@playwright/test";
import en from "../messages/en.json";
import ptBR from "../messages/pt-BR.json";
import { BRAZIL } from "../src/test/builders";
import { REAL } from "../src/test/realAnswers";
import type {
  ChatResponse,
  DemoPersona,
  DemoPersonasResponse,
  Locale,
  SessionSnapshot,
} from "../src/types/api";

/**
 * API simulada, com os tipos do contrato: se um campo mudar em src/types/api.ts e a resposta
 * daqui não acompanhar, o teste nem compila. E src/test/contract.test.ts compara estas respostas
 * com as que uma API de verdade deu.
 *
 * As frases do assistente são as dos catálogos do back-end, nos dois idiomas.
 */

const MENU = ["consultar_limite", "solicitar_aumento", "cotacao_cambio", "atualizar_perfil"];

const REPLIES = {
  "pt-BR": {
    welcome:
      "Olá! Bem-vindo ao Banco Ágil!\n\nSou seu assistente virtual e posso ajudar com:\n- Consultar limite de crédito\n- Solicitar aumento de limite\n- Cotação de moedas\n- Atualizar perfil financeiro\n\nPara começar, preciso validar sua identidade.\nQual é o seu CPF?",
    signedIn:
      "Você entrou como Maria Helena Santos (cliente de demonstração).\nScore 315, limite R$ 500,00\n\nComo posso ajudar?\n- Consultar limite de crédito\n- Solicitar aumento de limite\n- Cotação de moedas\n- Atualizar perfil financeiro",
    limit:
      "Seu limite atual: R$ 500,00\nScore: 315\nTeto do score: R$ 1.000,00\n\nHoje consigo aprovar até R$ 1.000,00 na hora.\n\nQuer pedir um aumento?",
    goodbye: "Obrigado por usar o Banco Ágil, Maria! Até logo.",
    notice:
      "Ambiente de demonstração com dados fictícios. Não use seu CPF real: escolha um cliente de demonstração ou crie uma conta de teste.",
  },
  en: {
    welcome:
      "Hello! Welcome to Banco Ágil!\n\nI'm your virtual assistant and I can help you with:\n- Check your credit limit\n- Request a limit increase\n- Exchange rates\n- Update your financial profile\n\nFirst, I need to confirm who you are.\nWhat is your CPF (Brazilian tax ID)?",
    signedIn:
      "You're signed in as Maria Helena Santos (demo customer).\nScore 315, limit R$ 500.00\n\nHow can I help?\n- Check your credit limit\n- Request a limit increase\n- Exchange rates\n- Update your financial profile",
    limit:
      "Current limit: R$ 500.00\nScore: 315\nScore ceiling: R$ 1,000.00\n\nI can approve up to R$ 1,000.00 right away today.\n\nWould you like to request an increase?",
    goodbye: "Thank you for using Banco Ágil, Maria! See you soon.",
    notice:
      "Demo environment with made-up data. Don't use your real CPF: pick a demo customer or create a test account.",
  },
} satisfies Record<Locale, Record<string, string>>;

const PEOPLE = [
  {
    id: "52998224725",
    nome: "Maria Helena Santos",
    primeiro_nome: "Maria",
    cpf: "52998224725",
    cpf_formatado: "529.982.247-25",
    data_nascimento: "1990-05-15",
    score: 315,
    limite_atual: 500,
    max_limit_for_score: 1000,
    goal_code: "denied",
    perfil: {
      "pt-BR": "Score 315, limite R$ 500,00, teto R$ 1.000,00: pedidos até R$ 1.000,00 são aprovados na hora; acima disso, negados e explicados",
      en: "Score 315, limit R$ 500.00, ceiling R$ 1,000.00: requests up to R$ 1,000.00 are approved on the spot; anything above is denied and explained",
    },
  },
  {
    id: "45074225078",
    nome: "Camila Oliveira Ramos",
    primeiro_nome: "Camila",
    cpf: "45074225078",
    cpf_formatado: "450.742.250-78",
    data_nascimento: "1987-02-09",
    score: 550,
    limite_atual: 3000,
    max_limit_for_score: 5000,
    goal_code: "approved",
    perfil: {
      "pt-BR": "Score 550, limite R$ 3.000,00, teto R$ 5.000,00: pedidos até R$ 5.000,00 são aprovados na hora; acima disso, negados e explicados",
      en: "Score 550, limit R$ 3,000.00, ceiling R$ 5,000.00: requests up to R$ 5,000.00 are approved on the spot; anything above is denied and explained",
    },
  },
  {
    id: "52685955631",
    nome: "Fernanda Rodrigues Silva",
    primeiro_nome: "Fernanda",
    cpf: "52685955631",
    cpf_formatado: "526.859.556-31",
    data_nascimento: "1988-04-18",
    score: 720,
    limite_atual: 8000,
    max_limit_for_score: 15000,
    goal_code: "review",
    perfil: {
      "pt-BR": "Score 720, limite R$ 8.000,00, teto R$ 15.000,00: pedidos até R$ 15.000,00 são aprovados na hora; até R$ 22.500,00, uma pessoa analisa",
      en: "Score 720, limit R$ 8,000.00, ceiling R$ 15,000.00: requests up to R$ 15,000.00 are approved on the spot; up to R$ 22,500.00, a person reviews them",
    },
  },
  {
    id: "44363185910",
    nome: "Patricia Souza Nascimento",
    primeiro_nome: "Patricia",
    cpf: "44363185910",
    cpf_formatado: "443.631.859-10",
    data_nascimento: "1976-06-14",
    score: 920,
    limite_atual: 50000,
    max_limit_for_score: 50000,
    goal_code: "at_ceiling",
    perfil: {
      "pt-BR": "Score 920, limite R$ 50.000,00, teto R$ 50.000,00: o limite já está no teto; pedidos até R$ 75.000,00 vão para uma pessoa analisar",
      en: "Score 920, limit R$ 50,000.00, ceiling R$ 50,000.00: the limit is already at the ceiling; requests up to R$ 75,000.00 go to a person for review",
    },
  },
] satisfies (Omit<DemoPersona, "perfil"> & { perfil: Record<Locale, string> })[];

/** Vira um id novo a cada resposta, como na API. Com um id repetido, o app acha que já a mostrou. */
const NEW_ID = "nova";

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
      message_id: NEW_ID,
      message: this.replies.welcome,
      state: "collecting_cpf",
      authenticated: false,
      locale: this.locale,
      ...BRAZIL,
      date_order: "dmy",
      user_name: null,
      current_agent: "triage",
      available_actions: ["autenticar"],
      expects: "cpf",
      pending_offer: null,
      proposed_action: null,
      revision: 1,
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
      account: "sandbox",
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
      ...BRAZIL,
      date_order: "dmy",
      user_name,
      current_agent,
      available_actions: MENU,
      expects: null,
      pending_offer: null,
      proposed_action: null,
      revision: 1,
      account: "sandbox",
      messages: messages.map((message) => ({ locale, insight: null, ...message })),
      ...overrides,
    } satisfies SessionSnapshot;
  }

  personas(): DemoPersonasResponse {
    return {
      demo_mode: true,
      signup_enabled: true,
      aviso: this.replies.notice,
      personas: PEOPLE.map((person) => ({
        ...person,
        ...BRAZIL,
        document: person.cpf,
        document_formatted: person.cpf_formatado,
        perfil: person.perfil[this.locale],
      })),
    };
  }

  /** Define o que um endereço responde. A última definição vale. */
  async on(path: string, respond: (route: Route) => unknown): Promise<void> {
    // Só o caminho: a lista de clientes também leva o país na busca.
    const isPath = ({ pathname }: URL) => pathname === `/api/${path}`;
    await this.page.route(isPath, async (route) => {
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
    let sent = 0;
    const next = () => {
      const answer = body as Partial<ChatResponse> | null;
      return answer?.message_id === NEW_ID ? { ...answer, message_id: `${path}-${(sent += 1)}` } : body;
    };
    return this.on(path, (route) => route.fulfill({ status, json: next() }));
  }

  /** Uma recusa gravada de uma API de verdade, com o cabeçalho que diz quanto esperar. */
  refuse(path: string, name: keyof typeof REAL.error): Promise<void> {
    const { status, body, retry_after } = REAL.error[name];
    const headers: Record<string, string> = retry_after ? { "Retry-After": retry_after } : {};
    return this.on(path, (route) => route.fulfill({ status, json: body, headers }));
  }

  /** O servidor não oferece este endereço: o modo demo ou o recurso está desligado. */
  notOffered(path: string): Promise<void> {
    return this.reply(path, { detail: "Not found" }, 404);
  }

  callsTo(path: string) {
    return this.calls.filter((call) => call.path === path);
  }

  async start(): Promise<void> {
    await this.refuse("unified/session", "session_not_found");
    await this.reply("demo/personas", this.personas());
    await this.reply("unified/init", this.response());
    await this.reply("unified/demo-login", this.signedIn());
    await this.reply("unified/chat", this.limit());
    await this.notOffered("agent-access");
    await this.reply("me/data", { support_cases: [] });
    await this.reply("review/cases", { items: [] });
  }
}

/**
 * Roda também no motor do Safari (ver o projeto `safari` em playwright.config.ts): celular, janelas e
 * foco, a primeira tela e um roteiro inteiro. É onde ele já se comportou diferente do Chrome.
 */
export const SAFARI = { tag: "@safari" };

/** Das telas medidas em várias larguras e nos dois temas, uma de telefone e uma de notebook bastam lá. */
export const onSafari = (width: number, colorScheme: "light" | "dark") =>
  (width === 375 && colorScheme === "light") || (width === 1280 && colorScheme === "dark") ? SAFARI : {};

interface Clipboard {
  /** Cola no campo com foco, como uma pessoa. */
  paste(text: string): Promise<void>;
  /** O que a página copiou. */
  read(): Promise<string>;
}

interface Options {
  /** Chega sem país escolhido, como um visitante novo (ver us.spec.ts). */
  freshVisitor: boolean;
}

interface Fixtures {
  api: MockApi;
  /** A área de transferência, nos navegadores que deixam um teste usá-la e nos que não deixam. */
  clipboard: Clipboard;
  /** Catálogo do idioma do teste: o texto esperado é o mesmo que o app usa. */
  copy: typeof ptBR;
  /** Endereço da página inicial no idioma do teste. */
  home: "/pt" | "/en";
}

export const test = base.extend<Fixtures & Options>({
  freshVisitor: [false, { option: true }],
  // `goto` volta quando a página carregou, e o React ainda pode levar um instante para assumir: um
  // Enter nesse meio tempo não envia nada, e o teste esperava para sempre. O WebKit perdia mais vezes.
  // Um teste sobre esse instante diz `waitUntil`, e aí nada espera por ele.
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      if (!options?.waitUntil) {
        // Só o campo da conversa: no laboratório o botão fica desativado até alguém escrever.
        const notReady = "form:has(input[name=message]) button[type=submit]:disabled";
        await page.waitForFunction((selector) => !document.querySelector(selector), notReady);
      }
      return response;
    };
    await provide(page);
  },
  // `auto`: a API é simulada mesmo no teste que não a menciona, e nada escapa para a rede.
  api: [
    async ({ page, locale, freshVisitor }, provide) => {
      const api = new MockApi(page, locale === "en-US" ? "en" : "pt-BR");
      // As respostas daqui são de clientes brasileiros, também em inglês, e /en abre nos Estados Unidos.
      if (!freshVisitor) {
        await page.addInitScript(() => sessionStorage.setItem("chat_country", "BR"));
      }
      await api.start();
      await provide(api);
    },
    { auto: true },
  ],
  clipboard: async ({ page, context, browserName }, provide) => {
    // Só o Chromium tem estas permissões. No WebKit a página escreve em uma de mentira, e o texto colado
    // chega de uma vez pelo teclado, que passa pelos mesmos eventos do campo.
    const isReal = browserName === "chromium";
    if (isReal) await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    else {
      await page.addInitScript(() => {
        let copied = "";
        const writeText = async (text: string) => void (copied = text);
        const value = { writeText, readText: async () => copied };
        Object.defineProperty(navigator, "clipboard", { value });
      });
    }
    await provide({
      read: () => page.evaluate(() => navigator.clipboard.readText()),
      async paste(text) {
        if (!isReal) return page.keyboard.insertText(text);
        await page.evaluate((value) => navigator.clipboard.writeText(value), text);
        await page.keyboard.press("ControlOrMeta+V");
      },
    });
  },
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
