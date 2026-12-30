import { describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { chatResponse, snapshot } from "@/test/builders";
import { fakeChatApi, memoryStorage } from "@/test/chat";
import type { SessionSnapshot } from "@/types/api";
import { ConversationStore } from "./store";

/** O que muda na conversa sem o cliente falar: a consulta em segundo plano e o recomeço. */

const messages: SessionSnapshot["messages"] = [
  { id: "m1", role: "assistant", content: "Seu pedido foi para análise" },
  { id: "m2", role: "assistant", content: "Seu pedido foi aprovado" },
];

async function setup() {
  const api = fakeChatApi({
    init: async () => chatResponse({ message_id: "m1", revision: 1 }),
    resume: async () => snapshot({ revision: 2, messages }),
    sendMessage: async () =>
      chatResponse({ message_id: "m2", message: "Seu pedido foi aprovado", revision: 2 }),
    demoReset: async () =>
      chatResponse({ session_id: "S1", message_id: "r1", message: "De volta ao começo" }),
  });
  const store = new ConversationStore(api, memoryStorage());
  await store.start("pt-BR");
  return { api, store, ids: () => store.getState().messages.map((message) => message.id) };
}

describe("consulta em segundo plano", () => {
  it("traz a resposta nova sem mostrar espera nem erro", async () => {
    const { store, ids } = await setup();
    const waits: boolean[] = [];
    store.subscribe(() => waits.push(store.getState().pending));
    expect(await store.refresh("pt-BR")).toBe(true);
    expect(ids()).toEqual(["m1", "m2"]);
    expect(waits).toEqual([false]);

    // A segunda consulta traz o mesmo: a tela nem redesenha.
    await store.refresh("pt-BR");
    expect(waits).toHaveLength(1);
  });

  it("uma falha de rede passa em silêncio, e uma sessão que acabou manda parar", async () => {
    const { api, store } = await setup();
    api.resume.mockRejectedValueOnce(new HttpError("network"));
    expect(await store.refresh("pt-BR")).toBe(true);
    expect(store.getState()).toMatchObject({ failure: null, reachable: true });

    api.resume.mockResolvedValueOnce(null);
    expect(await store.refresh("pt-BR")).toBe(false);
  });

  it("espera o tempo que o servidor pediu antes de perguntar de novo", async () => {
    vi.useFakeTimers();
    try {
      const { api, store } = await setup();
      api.resume.mockRejectedValueOnce(new HttpError("http", 429, undefined, 60));
      await store.refresh("pt-BR");
      vi.advanceTimersByTime(59_000);
      expect(await store.refresh("pt-BR")).toBe(true);
      expect(api.resume).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(1_000);
      await store.refresh("pt-BR");
      expect(api.resume).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("não pergunta enquanto um turno do cliente está no ar", async () => {
    const { api, store } = await setup();
    api.sendMessage.mockReturnValueOnce(new Promise(() => {}));
    void store.send("oi", "pt-BR");
    await store.refresh("pt-BR");
    expect(api.resume).not.toHaveBeenCalled();
  });

  it("descarta a resposta que o cliente ultrapassou falando", async () => {
    const { api, store, ids } = await setup();
    let answer!: (value: SessionSnapshot) => void;
    api.resume.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const asking = store.refresh("pt-BR");
    await store.send("oi", "pt-BR");
    const seen = ids();
    answer(snapshot({ revision: 1, messages: messages.slice(0, 1) }));
    await asking;
    expect(ids()).toEqual(seen);
  });

  it("a mesma resposta pelos dois caminhos aparece uma vez só", async () => {
    const { store, ids } = await setup();
    await store.refresh("pt-BR");
    await store.send("oi", "pt-BR");
    expect(ids().filter((id) => id === "m2")).toHaveLength(1);
  });
});

describe("reiniciar a demonstração", () => {
  it("troca a conversa pela da cópia nova", async () => {
    const { api, store, ids } = await setup();
    await store.resetDemo("en");
    expect(api.demoReset).toHaveBeenCalledWith("S1", expect.objectContaining({ locale: "en" }));
    expect(ids()).toEqual(["r1"]);
  });

  it("vale mesmo que a cópia nova conte as mudanças do zero, com o mesmo id", async () => {
    const { api, store, ids } = await setup();
    await store.refresh("pt-BR");
    api.demoReset.mockResolvedValueOnce(
      chatResponse({ session_id: "S1", message_id: "r1", revision: 0, user_name: "Fernanda" })
    );
    let late!: (value: SessionSnapshot) => void;
    api.resume.mockReturnValueOnce(new Promise((resolve) => (late = resolve)));
    const asking = store.refresh("pt-BR");
    await store.resetDemo("pt-BR");
    expect(store.getState().session).toMatchObject({ user_name: "Fernanda", revision: 0 });

    // A foto pedida antes do reinício chega agora, com uma revisão maior.
    late(snapshot({ revision: 9, messages, user_name: "Antiga" }));
    await asking;
    expect(ids()).toEqual(["r1"]);
    expect(store.getState().session.user_name).toBe("Fernanda");
  });

  it("entrar diz se deu certo, para quem ia continuar como a persona", async () => {
    const { api, store } = await setup();
    api.demoLogin.mockResolvedValueOnce(chatResponse({ session_id: "S2" }));
    expect(await store.loginAsPersona("fernanda", "pt-BR")).toBe(true);
    api.demoLogin.mockRejectedValueOnce(new HttpError("http", 503));
    expect(await store.loginAsPersona("fernanda", "pt-BR")).toBe(false);

    // Encerrar no meio da entrada: o pedido não pode ir para o atendimento novo.
    let enter!: (value: ReturnType<typeof chatResponse>) => void;
    api.demoLogin.mockReturnValueOnce(new Promise((resolve) => (enter = resolve)));
    const entering = store.loginAsPersona("fernanda", "pt-BR");
    void store.restart("pt-BR");
    enter(chatResponse({ session_id: "S3" }));
    expect(await entering).toBe(false);
  });

  it("se falhar, a conversa fica e o motivo aparece", async () => {
    const { api, store, ids } = await setup();
    api.demoReset.mockRejectedValueOnce(new HttpError("http", 503));
    await store.resetDemo("pt-BR");
    expect(ids()).toEqual(["m1"]);
    expect(store.getState().failure).toMatchObject({ reason: "starting" });
  });
});
