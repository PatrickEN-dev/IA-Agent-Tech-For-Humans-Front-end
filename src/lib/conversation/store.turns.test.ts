import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import type { ChatApi } from "@/services/api.service";
import { chatResponse, decision, persona, proposal } from "@/test/builders";
import { deferred, openStore } from "@/test/chat";

/** Os turnos da conversa: mensagens, confirmações e a entrada como cliente de demonstração. */

const PROPOSAL = proposal();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("enviar mensagens", () => {
  it("manda o idioma atual da interface em cada turno", async () => {
    const { api, store } = openStore();
    await store.start("pt-BR");
    await store.send("oi", "pt-BR");
    await store.send("hello", "en");
    expect(api.sendMessage.mock.calls.map(([, context]) => context.locale)).toEqual([
      "pt-BR",
      "en",
    ]);
  });

  it("adota o id novo quando a sessão expirou, sem apagar o que já está na tela", async () => {
    const { api, storage, store, texts } = openStore();
    await store.start("pt-BR");
    api.sendMessage.mockImplementation(async () =>
      chatResponse({ session_id: "S-NOVA", message: "Sua sessão anterior expirou" })
    );
    await store.send("oi", "pt-BR");
    await store.send("oi de novo", "pt-BR");

    expect(storage.value).toBe("S-NOVA");
    expect(api.sendMessage.mock.calls[1][0].sessionId).toBe("S-NOVA");
    expect(texts()).toHaveLength(5);
  });

  it("não envia texto vazio nem um segundo turno enquanto espera o primeiro", async () => {
    const { api, store } = openStore();
    await store.start("pt-BR");
    api.sendMessage.mockReturnValueOnce(new Promise(() => {}));
    void store.send("primeira", "pt-BR");
    await store.send("segunda", "pt-BR");
    await store.send("   ", "pt-BR");
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
  });

  it("uma mensagem que falhou é reenviada com o mesmo id e vai para o fim da conversa", async () => {
    const { api, store, texts } = openStore();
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
    const { api, store, texts } = openStore();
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
    const { api, storage, store } = openStore();
    api.init.mockResolvedValueOnce(chatResponse({ session_id: "S1", revision: 40 }));
    await store.start("pt-BR");
    api.sendMessage.mockResolvedValueOnce(chatResponse({ session_id: "S-NOVA", revision: 1 }));
    await store.send("oi", "pt-BR");
    expect(store.getState().session).toMatchObject({ session_id: "S-NOVA", revision: 1 });
    expect(storage.value).toBe("S-NOVA");
  });

  it("a resposta usa o id que o servidor deu a ela", async () => {
    const { api, store } = openStore();
    await store.start("pt-BR");
    api.sendMessage.mockResolvedValueOnce(chatResponse({ message_id: "m9" }));
    await store.send("oi", "pt-BR");
    expect(store.getState().messages.at(-1)!.id).toBe("m9");
  });

  it("a rede que volta desfaz o aviso de sem resposta; um servidor fora do ar, não", async () => {
    const { api, store } = openStore();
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
    const { api, storage, store } = openStore();
    await store.start("pt-BR");
    await store.loginAsPersona("maria", "pt-BR");
    api.sendMessage.mockRejectedValueOnce(new HttpError("http", 401));
    await store.send("meu limite", "pt-BR");

    expect(store.getState().session).toMatchObject({ state: "goodbye", user_name: null });
    expect(storage.value).toBeNull();
  });

  it("um 401 ao reiniciar a demonstração leva à mesma saída, com o motivo", async () => {
    const { api, storage, store } = openStore();
    await store.start("pt-BR");
    await store.loginAsPersona("maria", "pt-BR");
    api.demoReset.mockRejectedValueOnce(new HttpError("http", 401));
    await store.resetDemo("pt-BR");

    expect(store.getState()).toMatchObject({
      session: { state: "goodbye", authenticated: false },
      failure: { reason: "session_ended" },
    });
    expect(storage.value).toBeNull();
  });
});

describe("ação proposta", () => {
  it("confirma pelo id da ação, e tentar de novo repete o mesmo id", async () => {
    const { api, store, texts } = openStore();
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
    const { api, store, texts } = openStore();
    api.init.mockResolvedValueOnce(chatResponse({ session_id: "S1", proposed_action: PROPOSAL }));
    await store.start("pt-BR");
    const before = texts().length;

    api.resolveAction.mockRejectedValueOnce(new HttpError("timeout"));
    await store.resolveAction("confirm", "Confirmar", "pt-BR");
    await store.resolveAction("reject", "Agora não", "pt-BR");
    expect(texts().slice(before)).toEqual(["Agora não", "Feito"]);
  });

  it("uma decisão que foi para análise humana muda no lugar dela", async () => {
    const { api, store } = openStore();
    api.init.mockResolvedValueOnce(chatResponse({ session_id: "S1", decision: decision() }));
    await store.start("pt-BR");
    await store.send("oi", "pt-BR");
    store.updateDecision(decision({ outcome: "pending_review" }), "en");

    const [first, , last] = store.getState().messages;
    expect(first).toMatchObject({ decision: { outcome: "pending_review" }, decisionLocale: "en" });
    expect(last).toMatchObject({ decision: null });
  });

  it("sem proposta aberta, não faz nada", async () => {
    const { api, store } = openStore();
    await store.start("pt-BR");
    await store.resolveAction("confirm", "Confirmar", "pt-BR");
    expect(api.resolveAction).not.toHaveBeenCalled();
  });
});

describe("clientes de demonstração", () => {
  it("trocar de cliente limpa a conversa do anterior", async () => {
    const { api, storage, store, texts } = openStore();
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
    const { api, store, texts } = openStore();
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
    const { api, store } = openStore();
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
    const { api, store } = openStore();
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
    const { api, store } = openStore();
    const portuguese = deferred<Awaited<ReturnType<ChatApi["getPersonas"]>>>();
    const demo = (perfil: string) => ({
      demo_mode: true,
      signup_enabled: true,
      aviso: "",
      personas: [persona({ perfil })],
    });
    api.getPersonas.mockReturnValueOnce(portuguese.promise);
    api.getPersonas.mockResolvedValueOnce(demo("Fictional data"));

    const first = store.loadDemo("pt-BR");
    await store.loadDemo("en");
    portuguese.resolve(demo("Dados fictícios"));
    await first;
    await store.loadDemo("en");

    expect(store.getState().demo.personas[0].perfil).toBe("Fictional data");
    expect(api.getPersonas).toHaveBeenCalledTimes(2);
  });
});
