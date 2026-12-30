import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import type { ChatApi } from "@/services/api.service";
import type { ProposedAction } from "@/types/api";
import { chatResponse, decision, persona, snapshot } from "@/test/builders";
import { ConversationStore, type SessionIdStorage } from "./store";

const PROPOSAL: ProposedAction = {
  id: "acao-1",
  type: "limit_increase",
  current: 3000,
  proposed: 4500,
  expected_outcome: "approved",
  expires_at: "2026-12-30T15:00:00Z",
  origin: "chat",
};

function memoryStorage(initial: string | null = null): SessionIdStorage & { value: string | null } {
  return {
    value: initial,
    get() {
      return this.value;
    },
    set(sessionId) {
      this.value = sessionId;
    },
  };
}

/** Promessa que o teste resolve quando quiser: é assim que se segura uma resposta no ar. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function setup(savedId: string | null = null) {
  const api = {
    init: vi.fn<ChatApi["init"]>(async () => chatResponse({ session_id: "S1" })),
    resume: vi.fn<ChatApi["resume"]>(async () => null),
    sendMessage: vi.fn<ChatApi["sendMessage"]>(async () =>
      chatResponse({ session_id: "S1", message: "Resposta" })
    ),
    resolveAction: vi.fn<ChatApi["resolveAction"]>(async () =>
      chatResponse({ session_id: "S1", message: "Feito" })
    ),
    demoLogin: vi.fn<ChatApi["demoLogin"]>(async () =>
      chatResponse({ session_id: "S-MARIA", authenticated: true, user_name: "Maria" })
    ),
    getPersonas: vi.fn<ChatApi["getPersonas"]>(async () => null),
    demoReset: vi.fn<ChatApi["demoReset"]>(async () =>
      chatResponse({ session_id: "S-MARIA", message: "Tudo de volta ao começo", authenticated: true })
    ),
  };
  const storage = memoryStorage(savedId);
  const store = new ConversationStore(api, storage);
  const texts = () => store.getState().messages.map((message) => message.content);
  return { api, storage, store, texts };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("abrir a conversa", () => {
  it("abre uma sessão nova uma vez só, mesmo com o efeito do React rodando duas vezes", async () => {
    const { api, store } = setup();
    await Promise.all([store.start("en"), store.start("en")]);
    await store.start("en");

    expect(api.init).toHaveBeenCalledTimes(1);
    expect(api.init.mock.calls[0][0].locale).toBe("en");
    expect(store.getState().phase).toBe("ready");
  });

  it("só guarda a sessão depois que alguém escreve ou entra", async () => {
    const { storage, store } = setup();
    await store.start("en");
    // Recarregar aqui abre a tela inicial na hora, em vez de esperar pelo servidor.
    expect(storage.value).toBeNull();
    await store.send("oi", "en");
    expect(storage.value).not.toBeNull();

    const other = setup();
    await other.store.start("en");
    await other.store.loginAsPersona("maria", "en");
    expect(other.storage.value).not.toBeNull();
  });

  it("retoma a conversa guardada com a oferta, a proposta e os horários dela", async () => {
    const { api, store } = setup("S-ANTIGA");
    api.resume.mockResolvedValue(
      snapshot({
        session_id: "S-ANTIGA",
        authenticated: true,
        pending_offer: { intent: "interview" },
        proposed_action: PROPOSAL,
        messages: [
          { role: "assistant", content: "Olá", created_at: "2026-12-30T09:00:00-03:00" },
          { role: "user", content: "oi" },
          { role: "assistant", content: "Confirma?", created_at: "ontem" },
        ],
      })
    );
    await store.start("pt-BR");

    const { session, messages } = store.getState();
    expect(api.init).not.toHaveBeenCalled();
    expect(session.pending_offer).toEqual({ intent: "interview" });
    expect(session.proposed_action).toEqual(PROPOSAL);
    expect(messages[0].timestamp).toEqual(new Date("2026-12-30T12:00:00Z"));
    // Sem horário do servidor, a mensagem não ganha o horário da recarga.
    expect(messages[1].timestamp).toBeNull();
    expect(messages[2].timestamp).toBeNull();
    expect(messages.map((m) => m.role === "assistant" && m.proposedAction?.id)).toEqual([
      undefined,
      false,
      "acao-1",
    ]);
  });

  it("um 503 na recarga insiste na mesma sessão em vez de descartá-la", async () => {
    const { api, storage, store } = setup("S-ANTIGA");
    api.resume.mockRejectedValueOnce(new HttpError("http", 503));
    api.resume.mockResolvedValueOnce(snapshot({ session_id: "S-ANTIGA" }));

    const opening = store.start("pt-BR");
    await vi.advanceTimersByTimeAsync(1500);
    await opening;

    expect(api.init).not.toHaveBeenCalled();
    expect(storage.value).toBe("S-ANTIGA");
  });

  it("depois de três falhas mostra o erro, guarda a sessão e deixa tentar de novo", async () => {
    const { api, storage, store } = setup("S-ANTIGA");
    api.resume.mockRejectedValue(new HttpError("network"));

    const opening = store.start("pt-BR");
    await vi.advanceTimersByTimeAsync(4500);
    await opening;

    expect(api.resume).toHaveBeenCalledTimes(3);
    expect(store.getState()).toMatchObject({
      phase: "failed",
      pending: false,
      reachable: false,
      failure: { reason: "network" },
    });
    expect(storage.value).toBe("S-ANTIGA");

    api.resume.mockResolvedValue(snapshot({ session_id: "S-ANTIGA" }));
    await store.start("pt-BR");
    expect(store.getState()).toMatchObject({ phase: "ready", failure: null, reachable: true });
  });

  it("um servidor que responde que está iniciando ganha tempo para acordar, mas não para sempre", async () => {
    const { api, store } = setup();
    api.init.mockRejectedValue(new HttpError("http", 503));
    const opening = store.start("en");
    await vi.advanceTimersByTimeAsync(35_000);
    expect(store.getState()).toMatchObject({ phase: "connecting", slow: true, failure: null });

    api.init.mockResolvedValue(chatResponse());
    await vi.advanceTimersByTimeAsync(4500);
    await opening;
    expect(store.getState().phase).toBe("ready");

    const asleep = setup();
    asleep.api.init.mockRejectedValue(new HttpError("http", 503));
    const givingUp = asleep.store.start("en");
    await vi.advanceTimersByTimeAsync(95_000);
    await givingUp;
    expect(asleep.store.getState()).toMatchObject({
      phase: "failed",
      failure: { reason: "starting" },
    });
  });

  it("uma sessão que nunca mais abre deixa começar outra, em vez de prender o cliente", async () => {
    const { api, storage, store, texts } = setup("S-QUEBRADA");
    api.resume.mockRejectedValue(new HttpError("http", 500));
    const opening = store.start("pt-BR");
    await vi.advanceTimersByTimeAsync(4500);
    await opening;
    // É o que faz a tela mostrar "Iniciar novo atendimento" ao lado de "Tentar novamente".
    expect(store.getState().session.session_id).toBe("S-QUEBRADA");

    await store.restart("pt-BR");
    expect(store.getState().phase).toBe("ready");
    expect(storage.value).toBeNull();
    expect(texts()).toHaveLength(1);
  });

  it("sem conversa guardada, falhar ao abrir não finge que existe uma", async () => {
    const { api, store } = setup();
    api.init.mockRejectedValue(new HttpError("network"));
    const opening = store.start("en");
    await vi.advanceTimersByTimeAsync(4500);
    await opening;
    expect(store.getState()).toMatchObject({ phase: "failed", session: { session_id: null } });
  });

  it("retoma também uma sessão que ainda não tem mensagens", async () => {
    const { api, store } = setup("S-VAZIA");
    api.resume.mockResolvedValue(snapshot({ session_id: "S-VAZIA" }));
    await store.start("en");
    expect(store.getState()).toMatchObject({ phase: "ready", messages: [] });
  });

  it("avisa que está demorando só depois de quatro segundos", async () => {
    const { api, store } = setup();
    const answer = deferred<ReturnType<typeof chatResponse>>();
    api.init.mockReturnValue(answer.promise);

    const opening = store.start("pt-BR");
    await vi.advanceTimersByTimeAsync(3999);
    expect(store.getState().slow).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(store.getState().slow).toBe(true);

    answer.resolve(chatResponse());
    await opening;
    expect(store.getState().slow).toBe(false);
  });
});

describe("encerrar com uma resposta a caminho", () => {
  // O caso real: o cliente encerrava, a resposta atrasada chegava, e a tela voltava a mostrar
  // o nome e o limite dele dentro do atendimento seguinte.
  it.each(["antes", "depois"])("a resposta atrasada %s do novo início é ignorada", async (when) => {
    const { api, storage, store, texts } = setup();
    await store.start("pt-BR");
    await store.loginAsPersona("maria", "pt-BR");

    const late = deferred<ReturnType<typeof chatResponse>>();
    const reopened = deferred<ReturnType<typeof chatResponse>>();
    api.sendMessage.mockReturnValueOnce(late.promise);
    api.init.mockReturnValueOnce(reopened.promise);

    const turn = store.send("quero ver meu limite", "pt-BR");
    const restarting = store.restart("pt-BR", "tchau");
    const finishLate = () =>
      late.resolve(
        chatResponse({ session_id: "S-MARIA", message: "Limite R$ 500,00", user_name: "Maria" })
      );
    const finishInit = () =>
      reopened.resolve(chatResponse({ session_id: "S2", message: "Olá de novo" }));

    if (when === "antes") {
      finishLate();
      await turn;
      finishInit();
    } else {
      finishInit();
      await restarting;
      finishLate();
    }
    await Promise.all([turn, restarting]);

    expect(texts()).toEqual(["Olá de novo"]);
    expect(storage.value).toBeNull();
    expect(store.getState().session).toMatchObject({ authenticated: false, user_name: null });
    expect(store.getState().pending).toBe(false);
  });

  it("cancela a chamada em andamento", async () => {
    const { api, store } = setup();
    await store.start("pt-BR");
    api.sendMessage.mockReturnValueOnce(new Promise(() => {}));
    void store.send("oi", "pt-BR");
    const { signal } = api.sendMessage.mock.calls[0][1];

    expect(signal!.aborted).toBe(false);
    void store.restart("pt-BR");
    expect(signal!.aborted).toBe(true);
  });

  it("um início cancelado não volta a tentar por conta própria", async () => {
    const { api, store, texts } = setup();
    api.init.mockRejectedValueOnce(new HttpError("network"));
    const first = store.start("pt-BR");
    await vi.advanceTimersByTimeAsync(100);
    await store.restart("pt-BR");
    await vi.advanceTimersByTimeAsync(10_000);
    await first;

    expect(api.init).toHaveBeenCalledTimes(2);
    expect(texts()).toHaveLength(1);
  });

  it("se despede no servidor da sessão antiga, e só quando há o que encerrar", async () => {
    const { api, store } = setup();
    await store.start("en");
    api.sendMessage.mockRejectedValueOnce(new HttpError("network"));
    await store.restart("en", "goodbye");

    expect(api.sendMessage).toHaveBeenCalledTimes(1);
    expect(api.sendMessage.mock.calls[0][0]).toMatchObject({
      sessionId: "S1",
      message: "goodbye",
      keepalive: true,
    });

    api.sendMessage.mockResolvedValueOnce(chatResponse({ state: "goodbye" }));
    await store.send("bye", "en");
    await store.restart("en", "goodbye");
    expect(api.sendMessage).toHaveBeenCalledTimes(2);
  });
});

it("o rascunho não passa de um cliente para o próximo", async () => {
  const { store } = setup();
  await store.start("pt-BR");
  store.draft = "meu CPF é 529";
  await store.restart("pt-BR");
  expect(store.draft).toBe("");
});

describe("enviar mensagens", () => {
  it("manda o idioma atual da interface em cada turno", async () => {
    const { api, store } = setup();
    await store.start("pt-BR");
    await store.send("oi", "pt-BR");
    await store.send("hello", "en");
    expect(api.sendMessage.mock.calls.map(([, context]) => context.locale)).toEqual([
      "pt-BR",
      "en",
    ]);
  });

  it("adota o id novo quando a sessão expirou, sem apagar o que já está na tela", async () => {
    const { api, storage, store, texts } = setup();
    await store.start("pt-BR");
    api.sendMessage.mockResolvedValue(
      chatResponse({ session_id: "S-NOVA", message: "Sua sessão anterior expirou" })
    );
    await store.send("oi", "pt-BR");
    await store.send("oi de novo", "pt-BR");

    expect(storage.value).toBe("S-NOVA");
    expect(api.sendMessage.mock.calls[1][0].sessionId).toBe("S-NOVA");
    expect(texts()).toHaveLength(5);
  });

  it("não envia texto vazio nem um segundo turno enquanto espera o primeiro", async () => {
    const { api, store } = setup();
    await store.start("pt-BR");
    api.sendMessage.mockReturnValueOnce(new Promise(() => {}));
    void store.send("primeira", "pt-BR");
    await store.send("segunda", "pt-BR");
    await store.send("   ", "pt-BR");
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
  });

  it("uma mensagem que falhou é reenviada com o mesmo id e vai para o fim da conversa", async () => {
    const { api, store, texts } = setup();
    await store.start("pt-BR");
    api.sendMessage.mockRejectedValueOnce(new HttpError("timeout"));
    await store.send("aumentar para 10 mil", "pt-BR");

    const failed = store.getState().messages.at(-1)!;
    expect(failed).toMatchObject({ status: "failed", failure: { reason: "timeout" } });
    expect(store.getState().reachable).toBe(false);

    await store.send("outra coisa", "pt-BR");
    await store.retry(failed.id, "pt-BR");

    const ids = api.sendMessage.mock.calls.map(([turn]) => turn.clientMessageId);
    expect(ids[2]).toBe(ids[0]);
    expect(ids[1]).not.toBe(ids[0]);
    expect(texts().slice(-2)).toEqual(["aumentar para 10 mil", "Resposta"]);
    expect(store.getState().messages.some((m) => m.role === "user" && m.status === "failed")).toBe(
      false
    );
  });

  it("a resposta guardada de uma mensagem antiga não traz de volta os botões daquele momento", async () => {
    const { api, store, texts } = setup();
    await store.start("pt-BR");
    // O servidor recebeu o pedido e abriu a proposta, mas a resposta se perdeu no caminho.
    api.sendMessage.mockRejectedValueOnce(new HttpError("timeout"));
    await store.send("aumentar para 4.500", "pt-BR");
    const failed = store.getState().messages.at(-1)!;

    api.sendMessage.mockResolvedValueOnce(
      chatResponse({ message: "Cancelado", state: "authenticated", expects: null, revision: 5 })
    );
    await store.send("cancelar", "pt-BR");
    api.sendMessage.mockResolvedValueOnce(
      chatResponse({ message: "Confirma?", expects: "yes_no", proposed_action: PROPOSAL, revision: 4 })
    );
    await store.retry(failed.id, "pt-BR");

    expect(texts().at(-1)).toBe("Confirma?");
    expect(store.getState().messages.at(-1)).toMatchObject({ proposedAction: null });
    expect(store.getState().session).toMatchObject({
      state: "authenticated",
      proposed_action: null,
      revision: 5,
    });
  });

  it("uma sessão nova recomeça a contagem, e a resposta dela sempre vale", async () => {
    const { api, storage, store } = setup();
    api.init.mockResolvedValueOnce(chatResponse({ session_id: "S1", revision: 40 }));
    await store.start("pt-BR");
    api.sendMessage.mockResolvedValueOnce(chatResponse({ session_id: "S-NOVA", revision: 1 }));
    await store.send("oi", "pt-BR");
    expect(store.getState().session).toMatchObject({ session_id: "S-NOVA", revision: 1 });
    expect(storage.value).toBe("S-NOVA");
  });

  it("a resposta usa o id que o servidor deu a ela", async () => {
    const { api, store } = setup();
    await store.start("pt-BR");
    api.sendMessage.mockResolvedValueOnce(chatResponse({ message_id: "m9" }));
    await store.send("oi", "pt-BR");
    expect(store.getState().messages.at(-1)!.id).toBe("m9");
  });

  it("a rede que volta desfaz o aviso de sem resposta; um servidor fora do ar, não", async () => {
    const { api, store } = setup();
    await store.start("pt-BR");
    store.setBrowserOnline(false);
    api.sendMessage.mockRejectedValueOnce(new HttpError("network"));
    await store.send("oi", "pt-BR");
    store.setBrowserOnline(true);
    expect(store.getState()).toMatchObject({ browserOnline: true, reachable: true });

    api.sendMessage.mockRejectedValueOnce(new HttpError("http", 503));
    await store.send("oi", "pt-BR");
    store.setBrowserOnline(true);
    expect(store.getState().reachable).toBe(false);
  });

  it("um 401 leva à tela de encerramento, sem deixar o nome do cliente para trás", async () => {
    const { api, storage, store } = setup();
    await store.start("pt-BR");
    await store.loginAsPersona("maria", "pt-BR");
    api.sendMessage.mockRejectedValueOnce(new HttpError("http", 401));
    await store.send("meu limite", "pt-BR");

    expect(store.getState().session).toMatchObject({ state: "goodbye", user_name: null });
    expect(storage.value).toBeNull();
  });
});

describe("ação proposta", () => {
  it("confirma pelo id da ação, e tentar de novo repete o mesmo id", async () => {
    const { api, store, texts } = setup();
    api.init.mockResolvedValueOnce(chatResponse({ session_id: "S1", proposed_action: PROPOSAL }));
    await store.start("pt-BR");

    api.resolveAction.mockRejectedValueOnce(new HttpError("timeout"));
    await store.resolveAction("confirm", "Confirmar", "pt-BR");
    await store.retry(store.getState().messages.at(-1)!.id, "pt-BR");

    const turns = api.resolveAction.mock.calls.map(([turn]) => turn);
    expect(turns).toEqual([
      { sessionId: "S1", actionId: "acao-1", decision: "confirm" },
      { sessionId: "S1", actionId: "acao-1", decision: "confirm" },
    ]);
    expect(api.sendMessage).not.toHaveBeenCalled();
    expect(texts().slice(-2)).toEqual(["Confirmar", "Feito"]);
  });

  it("clicar de novo depois de uma falha troca a mensagem que falhou, em vez de somar outra", async () => {
    const { api, store, texts } = setup();
    api.init.mockResolvedValueOnce(chatResponse({ session_id: "S1", proposed_action: PROPOSAL }));
    await store.start("pt-BR");
    const before = texts().length;

    api.resolveAction.mockRejectedValueOnce(new HttpError("timeout"));
    await store.resolveAction("confirm", "Confirmar", "pt-BR");
    await store.resolveAction("reject", "Agora não", "pt-BR");
    expect(texts().slice(before)).toEqual(["Agora não", "Feito"]);
  });

  it("uma decisão que foi para análise humana muda no lugar dela", async () => {
    const { api, store } = setup();
    api.init.mockResolvedValueOnce(chatResponse({ session_id: "S1", decision: decision() }));
    await store.start("pt-BR");
    await store.send("oi", "pt-BR");
    store.updateDecision(decision({ outcome: "pending_review" }), "en");

    const [first, , last] = store.getState().messages;
    expect(first).toMatchObject({ decision: { outcome: "pending_review" }, decisionLocale: "en" });
    expect(last).toMatchObject({ decision: null });
  });

  it("sem proposta aberta, não faz nada", async () => {
    const { api, store } = setup();
    await store.start("pt-BR");
    await store.resolveAction("confirm", "Confirmar", "pt-BR");
    expect(api.resolveAction).not.toHaveBeenCalled();
  });
});

describe("clientes de demonstração", () => {
  it("trocar de cliente limpa a conversa do anterior", async () => {
    const { api, storage, store, texts } = setup();
    await store.start("pt-BR");
    await store.loginAsPersona("maria", "pt-BR");
    await store.send("meu limite", "pt-BR");
    api.demoLogin.mockResolvedValueOnce(
      chatResponse({ session_id: "S-PAT", message: "Olá, Patricia", authenticated: true })
    );
    await store.loginAsPersona("patricia", "pt-BR");

    expect(texts()).toEqual(["Olá, Patricia"]);
    expect(storage.value).toBe("S-PAT");
  });

  it("falhar ao entrar mostra o motivo e mantém a conversa", async () => {
    const { api, store, texts } = setup();
    await store.start("pt-BR");
    api.demoLogin.mockRejectedValueOnce(new HttpError("http", 429, "Calma", 12));
    await store.loginAsPersona("maria", "pt-BR");

    expect(store.getState().failure).toEqual({
      reason: "rate_limited",
      detail: null,
      retryAfterSeconds: 12,
    });
    expect(texts()).toHaveLength(1);
  });

  it("insiste quando a lista falha, porque ela é a entrada de quem não tem CPF", async () => {
    const { api, store } = setup();
    api.getPersonas.mockRejectedValueOnce(new HttpError("http", 503));
    api.getPersonas.mockResolvedValueOnce({
      demo_mode: true,
      signup_enabled: true,
      aviso: "Dados fictícios",
      personas: [persona()],
    });
    const loading = store.loadDemo("pt-BR");
    await vi.advanceTimersByTimeAsync(1500);
    await loading;
    expect(store.getState().demo.personas).toHaveLength(1);
    expect(store.getState().demoStatus).toBe("ready");
  });

  it("desiste depois de três falhas sem atrapalhar o chat, e a troca de idioma tenta de novo", async () => {
    const { api, store } = setup();
    api.getPersonas.mockRejectedValue(new HttpError("network"));
    const loading = store.loadDemo("pt-BR");
    await vi.advanceTimersByTimeAsync(4500);
    await loading;
    expect(api.getPersonas).toHaveBeenCalledTimes(3);
    expect(store.getState()).toMatchObject({
      failure: null,
      pending: false,
      demoStatus: "failed",
    });

    api.getPersonas.mockReset().mockResolvedValue(null);
    await store.loadDemo("en");
    expect(api.getPersonas).toHaveBeenCalledTimes(1);
    expect(store.getState().demoStatus).toBe("off");
  });

  it("a lista acompanha o idioma, e a resposta do idioma anterior não vence a do atual", async () => {
    const { api, store } = setup();
    const portuguese = deferred<Awaited<ReturnType<ChatApi["getPersonas"]>>>();
    const demo = (aviso: string) => ({
      demo_mode: true,
      signup_enabled: true,
      aviso,
      personas: [persona()],
    });
    api.getPersonas.mockReturnValueOnce(portuguese.promise);
    api.getPersonas.mockResolvedValueOnce(demo("Fictional data"));

    const first = store.loadDemo("pt-BR");
    await store.loadDemo("en");
    portuguese.resolve(demo("Dados fictícios"));
    await first;
    await store.loadDemo("en");

    expect(store.getState().demo.notice).toBe("Fictional data");
    expect(api.getPersonas).toHaveBeenCalledTimes(2);
  });
});
