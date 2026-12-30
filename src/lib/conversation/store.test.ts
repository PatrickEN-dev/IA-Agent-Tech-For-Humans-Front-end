import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { chatResponse, proposal, snapshot, turnTrace } from "@/test/builders";
import { deferred, openStore } from "@/test/chat";
import type { ChatMessage } from "@/types/chat";
import { ConversationStore } from "./store";

/** Abrir, retomar e encerrar a conversa. O que acontece dentro dela está em store.turns.test.ts. */

const PROPOSAL = proposal();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("abrir a conversa", () => {
  it("abre uma sessão nova uma vez só, mesmo com o efeito do React rodando duas vezes", async () => {
    const { api, store } = openStore();
    await Promise.all([store.start("en"), store.start("en")]);
    await store.start("en");

    expect(api.init).toHaveBeenCalledTimes(1);
    expect(api.init.mock.calls[0][0].locale).toBe("en");
    expect(store.getState().phase).toBe("ready");
  });

  it("só guarda a sessão depois que alguém escreve ou entra", async () => {
    const { storage, store } = openStore();
    await store.start("en");
    // Recarregar aqui abre a tela inicial na hora, em vez de esperar pelo servidor.
    expect(storage.value).toBeNull();
    await store.send("oi", "en");
    expect(storage.value).not.toBeNull();

    const other = openStore();
    await other.store.start("en");
    await other.store.loginAsPersona("maria", "en");
    expect(other.storage.value).not.toBeNull();
  });

  it("retoma a conversa guardada com a oferta, a proposta e os horários dela", async () => {
    const { api, store } = openStore("S-ANTIGA");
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

  it("a recarga traz de volta o clique em Confirmar, e não o que veio antes de entrar", async () => {
    const { api, store, storage, clicks } = openStore();
    const signedIn = chatResponse({ session_id: "S1", authenticated: true, message: "Você entrou" });
    api.demoLogin.mockResolvedValue({ ...signedIn, trace: turnTrace({ decided_by: "persona" }) });
    api.sendMessage.mockResolvedValue(
      chatResponse({ session_id: "S1", message: "Confirma?", proposed_action: PROPOSAL })
    );
    api.resolveAction.mockResolvedValue(chatResponse({ session_id: "S1", message: "Feito" }));
    await store.start("pt-BR");
    await store.loginAsPersona("maria", "pt-BR");
    await store.send("quero 900", "pt-BR");
    await store.resolveAction("confirm", "Confirmar", "pt-BR");
    const before = store.getState().messages;
    expect(before.map((message) => message.content)).toEqual([
      "Você entrou",
      "quero 900",
      "Confirma?",
      "Confirmar",
      "Feito",
    ]);

    // O que o servidor guarda: a saudação de antes de entrar, e nenhuma fala no lugar do clique.
    const [greeting, asked, proposed, , done] = before;
    const kept = [greeting, asked, proposed, done].map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content,
      created_at: message.timestamp!.toISOString(),
      trace: message.role === "assistant" ? message.trace : null,
    }));
    const saved = snapshot({
      session_id: "S1",
      authenticated: true,
      messages: [{ id: "m-welcome", role: "assistant", content: "Olá! Qual é o seu CPF?" }, ...kept],
    });
    api.resume.mockResolvedValue(saved);
    const reloaded = new ConversationStore(api, storage, clicks);
    await reloaded.start("pt-BR");
    const after = reloaded.getState().messages;
    const seen = (messages: ChatMessage[]) =>
      messages.map(({ id, role, content, timestamp }) => ({ id, role, content, timestamp }));
    expect(seen(after)).toEqual(seen(before));
    // O cartão da proposta volta junto: é ele que diz "Confirmado por você".
    expect(after[2]).toMatchObject({ proposedAction: PROPOSAL });

    // Um servidor que passe a guardar o clique já manda a fala dele, e ela não aparece duas vezes.
    const own = { id: "do-servidor", role: "user" as const, content: "Confirmar" };
    api.resume.mockResolvedValue({ ...saved, messages: saved.messages.toSpliced(-1, 0, own) });
    const next = new ConversationStore(api, storage, clicks);
    await next.start("pt-BR");
    expect(next.getState().messages).toHaveLength(before.length);
  });

  it("encerrar esquece os cliques, que eram do cliente anterior", async () => {
    const { api, store, clicks } = openStore();
    api.init.mockResolvedValueOnce(chatResponse({ session_id: "S1", proposed_action: PROPOSAL }));
    await store.start("en");
    await store.resolveAction("reject", "Not now", "en");
    expect(clicks.value).toHaveLength(1);
    await store.restart("en");
    expect(clicks.value).toEqual([]);
  });

  it("um 503 na recarga insiste na mesma sessão em vez de descartá-la", async () => {
    const { api, storage, store } = openStore("S-ANTIGA");
    api.resume.mockRejectedValueOnce(new HttpError("http", 503));
    api.resume.mockResolvedValueOnce(snapshot({ session_id: "S-ANTIGA" }));

    const opening = store.start("pt-BR");
    await vi.advanceTimersByTimeAsync(1500);
    await opening;

    expect(api.init).not.toHaveBeenCalled();
    expect(storage.value).toBe("S-ANTIGA");
  });

  it("depois de três falhas mostra o erro, guarda a sessão e deixa tentar de novo", async () => {
    const { api, storage, store } = openStore("S-ANTIGA");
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
    const { api, store } = openStore();
    api.init.mockRejectedValue(new HttpError("http", 503));
    const opening = store.start("en");
    await vi.advanceTimersByTimeAsync(35_000);
    expect(store.getState()).toMatchObject({ phase: "connecting", slow: true, failure: null });

    api.init.mockResolvedValue(chatResponse());
    await vi.advanceTimersByTimeAsync(4500);
    await opening;
    expect(store.getState().phase).toBe("ready");

    const asleep = openStore();
    asleep.api.init.mockRejectedValue(new HttpError("http", 503));
    const givingUp = asleep.store.start("en");
    await vi.advanceTimersByTimeAsync(95_000);
    await givingUp;
    expect(asleep.store.getState()).toMatchObject({
      phase: "failed",
      failure: { reason: "starting" },
    });
  });

  it("um pedido recusado não se repete: insistir gastaria o limite de quem já passou dele", async () => {
    const { api, store } = openStore();
    api.init.mockRejectedValue(new HttpError("http", 429, undefined, 30));
    const opening = store.start("en");
    await vi.advanceTimersByTimeAsync(10_000);
    await opening;
    expect(api.init).toHaveBeenCalledTimes(1);
    expect(store.getState()).toMatchObject({
      phase: "failed",
      failure: { reason: "rate_limited", retryAfterSeconds: 30 },
    });
  });

  it("uma sessão que nunca mais abre deixa começar outra, em vez de prender o cliente", async () => {
    const { api, storage, store, texts } = openStore("S-QUEBRADA");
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
    const { api, store } = openStore();
    api.init.mockRejectedValue(new HttpError("network"));
    const opening = store.start("en");
    await vi.advanceTimersByTimeAsync(4500);
    await opening;
    expect(store.getState()).toMatchObject({ phase: "failed", session: { session_id: null } });
  });

  it("retoma também uma sessão que ainda não tem mensagens", async () => {
    const { api, store } = openStore("S-VAZIA");
    api.resume.mockResolvedValue(snapshot({ session_id: "S-VAZIA" }));
    await store.start("en");
    expect(store.getState()).toMatchObject({ phase: "ready", messages: [] });
  });

  it("avisa que está demorando só depois de quatro segundos", async () => {
    const { api, store } = openStore();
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
    const { api, storage, store, texts } = openStore();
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
    const { api, store } = openStore();
    await store.start("pt-BR");
    api.sendMessage.mockReturnValueOnce(new Promise(() => {}));
    void store.send("oi", "pt-BR");
    const { signal } = api.sendMessage.mock.calls[0][1];

    expect(signal!.aborted).toBe(false);
    void store.restart("pt-BR");
    expect(signal!.aborted).toBe(true);
  });

  it("um início cancelado não volta a tentar por conta própria", async () => {
    const { api, store, texts } = openStore();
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
    const { api, store } = openStore();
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

it("o rascunho não passa de um cliente para o próximo, por nenhuma das saídas", async () => {
  const { api, store } = openStore();
  await store.start("pt-BR");
  // Na porta ainda não há cliente anterior: quem escreve e depois escolhe entrar é a mesma pessoa.
  store.draft = "529";
  await store.loginAsPersona("maria", "pt-BR");
  expect(store).toMatchObject({ draft: "529" });
  expect(store.getState().ended).toBe(0);

  store.draft = "meu CPF é 529";
  await store.restart("pt-BR");
  expect(store.draft).toBe("");
  expect(store.getState().ended).toBe(1);

  await store.loginAsPersona("maria", "pt-BR");
  api.sendMessage.mockRejectedValueOnce(new HttpError("http", 401));
  store.draft = "e a minha renda";
  await store.send("oi", "pt-BR");
  await store.loginAsPersona("patricia", "pt-BR");
  expect(store.draft).toBe("");
  expect(store.getState().ended).toBe(2);
});
