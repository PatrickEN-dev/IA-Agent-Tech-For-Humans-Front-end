import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INITIAL_STATE, NO_SESSION } from "@/lib/conversation/state";
import { ConversationStore } from "@/lib/conversation/store";
import { HttpError } from "@/lib/http";
import { chatResponse, persona, snapshot } from "@/test/builders";
import { fakeChatApi, memoryStorage } from "@/test/chat";
import type {
  ChatResponse,
  Country,
  Decision,
  DemoPersonasResponse,
  ProposedAction,
} from "@/types/api";
import { parseSavedScene, progressOf, SceneRunner, type SavedScene, type SceneStorage } from "./runner";

const PEOPLE: DemoPersonasResponse = {
  demo_mode: true,
  signup_enabled: true,
  aviso: "Dados fictícios",
  personas: [
    persona({ id: "maria", primeiro_nome: "Maria", goal_code: "denied" }),
    persona({ id: "fernanda", primeiro_nome: "Fernanda", goal_code: "review" }),
  ],
};

const signedIn = (overrides: Partial<ChatResponse> = {}) =>
  chatResponse({ state: "authenticated", authenticated: true, user_name: "Ana", ...overrides });

const PROPOSAL = { id: "acao-1" } as ProposedAction;
const PENDING = { protocol: "P1", outcome: "pending_review", decided_by: "policy" } as Decision;

function setup(saved: string | null = null) {
  const enter = async () => signedIn();
  const api = fakeChatApi({
    sendMessage: enter,
    resolveAction: enter,
    demoLogin: enter,
    demoReset: enter,
    getPersonas: async () => PEOPLE,
  });
  const chat = new ConversationStore(api, memoryStorage(saved));
  const runner = new SceneRunner(chat);
  const open = async () => {
    await chat.start("pt-BR");
    await chat.loadDemo("pt-BR");
  };
  const progress = () => progressOf(runner.getState(), chat.getState());
  const settle = () => vi.advanceTimersByTimeAsync(0);
  return { api, chat, runner, open, progress, settle };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("escolher um roteiro", () => {
  it("com o servidor dormindo, espera e entra sozinho, no idioma que a tela tiver", async () => {
    const { api, runner, open, progress, settle } = setup();
    let wake!: (response: ChatResponse) => void;
    api.init.mockReturnValueOnce(new Promise((resolve) => (wake = resolve)));
    const opened = open();

    runner.choose("denial", "pt-BR");
    await vi.advanceTimersByTimeAsync(40_000);
    expect(runner.getState().queued).toBe("denial");
    expect(api.demoLogin).not.toHaveBeenCalled();

    runner.setLocale("en");
    wake(chatResponse());
    await opened;
    await settle();

    expect(api.demoLogin).toHaveBeenCalledTimes(1);
    expect(api.demoLogin.mock.calls[0][0].personaId).toBe("maria");
    expect(api.demoLogin.mock.calls[0][1].locale).toBe("en");
    expect(progress()).toMatchObject({ id: "denial", index: 0, blocked: false });
    // Entrar não manda nada: a primeira mensagem espera um clique.
    expect(api.sendMessage).not.toHaveBeenCalled();
  });

  it("trocar de ideia durante a espera vale a última escolha", async () => {
    const { api, runner, open, settle } = setup();
    runner.choose("denial", "pt-BR");
    runner.choose("review", "pt-BR");
    await open();
    await settle();
    expect(api.demoLogin.mock.calls.map(([login]) => login.personaId)).toEqual(["fernanda"]);
  });

  it("uma falha ao entrar não deixa um roteiro pela metade", async () => {
    const { api, chat, runner, open, settle } = setup();
    await open();
    api.demoLogin.mockRejectedValueOnce(new HttpError("http", 503));
    runner.choose("denial", "pt-BR");
    await settle();
    expect(runner.getState()).toEqual({ queued: null, active: null, sent: null });
    expect(chat.getState().failure?.reason).toBe("starting");

    runner.choose("denial", "pt-BR");
    await settle();
    expect(runner.getState().active).toBe("denial");
  });

  it("quem escreve antes de o roteiro começar fica com a conversa dele", async () => {
    const { api, chat, runner, settle } = setup();
    await chat.start("pt-BR");
    runner.choose("denial", "pt-BR");
    api.sendMessage.mockResolvedValueOnce(chatResponse({ state: "collecting_birthdate" }));
    await chat.send("529.982.247-25", "pt-BR");
    await chat.loadDemo("pt-BR");
    await settle();
    expect(runner.getState().queued).toBeNull();
    expect(api.demoLogin).not.toHaveBeenCalled();
  });

  it("um roteiro pedido por cima de uma conversa retomada ainda começa", async () => {
    const { api, chat, runner, open, settle } = setup("S-ANTIGA");
    api.resume.mockResolvedValueOnce(
      snapshot({
        authenticated: true,
        state: "authenticated",
        messages: [{ role: "user", content: "oi" }],
      })
    );
    runner.choose("denial", "pt-BR");
    await open();
    await settle();
    expect(runner.getState().active).toBe("denial");
    expect(chat.getState().messages.some((message) => message.role === "user")).toBe(false);
  });

  it("fora do modo demo, ou sem o cliente do roteiro, a escolha é esquecida", async () => {
    const off = setup();
    off.api.getPersonas.mockResolvedValue(null);
    off.runner.choose("denial", "pt-BR");
    await off.open();
    expect(off.runner.getState().queued).toBeNull();

    const partial = setup();
    partial.runner.choose("cost", "pt-BR");
    await partial.open();
    expect(partial.runner.getState().queued).toBeNull();
    expect(partial.api.demoLogin).not.toHaveBeenCalled();
  });
});

describe("recarregar no meio", () => {
  const memory = (value: SavedScene | null): SceneStorage & { value: SavedScene | null } => ({
    value,
    get() {
      return this.value;
    },
    set(scene) {
      this.value = scene;
    },
  });
  const SENT = { active: "denial", sent: { step: 0, messageId: "u1" } } as const;
  const asked = { id: "u1", role: "user" as const, content: "quero 15 mil" };

  /** A página nova: outra memória, com o que a aba guardou e o que o servidor devolve. */
  async function reopened(saved: SavedScene, messages = [asked], authenticated = true) {
    const storage = memory(saved);
    const kept = snapshot({ state: "authenticated", authenticated, messages });
    const api = fakeChatApi({ resume: async () => kept, getPersonas: async () => PEOPLE });
    const chat = new ConversationStore(api, memoryStorage("sessao-1"));
    const runner = new SceneRunner(chat, storage);
    await chat.start("pt-BR");
    return { chat, runner, storage, progress: () => progressOf(runner.getState(), chat.getState()) };
  }

  it("continua do passo em que estava, e fechar o roteiro esquece", async () => {
    const { runner, storage, progress } = await reopened(SENT);
    expect(progress()).toMatchObject({ id: "denial", index: 1 });
    runner.leave();
    expect(storage.value).toBeNull();
  });

  it("o roteiro começado nesta página fica guardado, com a mensagem de cada passo", async () => {
    const storage = memory(null);
    const { api, chat, open, settle } = setup();
    const runner = new SceneRunner(chat, storage);
    await open();
    runner.choose("denial", "pt-BR");
    await settle();
    expect(storage.value).toEqual({ active: "denial", sent: null });
    runner.sendStep("pt-BR");
    const id = api.sendMessage.mock.calls[0][0].clientMessageId;
    expect(storage.value).toEqual({ active: "denial", sent: { step: 0, messageId: id } });
  });

  it("não volta em outra conversa nem em uma sessão que venceu", async () => {
    const other = await reopened(SENT, [{ ...asked, id: "u2" }]);
    const expired = await reopened(SENT, [asked], false);
    for (const { progress, storage } of [other, expired]) {
      expect(progress()).toBeNull();
      expect(storage.value).toBeNull();
    }
  });

  it("o que outra versão do app guardou é ignorado", () => {
    expect(parseSavedScene(JSON.stringify(SENT))).toEqual(SENT);
    const broken = [null, "", "{", "[]", '{"active":"x","sent":null}', '{"active":"denial"}'];
    const steps = [9, -1, 0.5, "0"].map((step) => ({ ...SENT, sent: { step, messageId: "u1" } }));
    for (const saved of [...broken, ...steps.map((each) => JSON.stringify(each))]) {
      expect(parseSavedScene(saved)).toBeNull();
    }
  });
});

describe("os passos", () => {
  it("as frases são as do país da conta, em qualquer idioma da tela", () => {
    const first = (country?: Country) => {
      const chat = { ...INITIAL_STATE, session: { ...NO_SESSION, country } };
      const step = progressOf({ queued: null, active: "denial", sent: null }, chat)?.step;
      return step?.kind === "message" ? step.text : null;
    };
    expect(first("US")).toEqual({
      en: "I want to raise my limit to $5,000",
      "pt-BR": "quero aumentar meu limite para 5 mil dólares",
    });
    // Um back-end antigo não diz o país, e só tem os clientes brasileiros.
    expect(first(undefined)).toEqual(first("BR"));
    expect(first("BR")?.["pt-BR"]).toBe("quero aumentar meu limite para 15 mil");
  });

  async function started(id: "denial" | "review") {
    const all = setup();
    await all.open();
    all.runner.choose(id, "en");
    await all.settle();
    return all;
  }

  it("cada clique manda uma frase no idioma da tela, e o último encerra", async () => {
    const { api, runner, progress, settle } = await started("denial");
    runner.sendStep("en");
    // O próximo só aparece quando a resposta chega, e um clique duplo não manda duas vezes.
    expect(progress()).toMatchObject({ index: 0, blocked: true });
    runner.sendStep("en");
    await settle();
    expect(progress()).toMatchObject({ index: 1, blocked: false });

    runner.sendStep("pt-BR");
    await settle();
    expect(api.sendMessage.mock.calls.map(([turn]) => turn.message)).toEqual([
      "I want to raise my limit to 15 thousand",
      "por que foi negado?",
    ]);
    expect(progress()).toMatchObject({ index: 2, total: 2, step: null });
  });

  it("uma mensagem que falhou segura o passo até ser reenviada", async () => {
    const { api, chat, runner, progress, settle } = await started("denial");
    api.sendMessage.mockRejectedValueOnce(new HttpError("http", 503));
    runner.sendStep("en");
    await settle();
    expect(progress()).toMatchObject({ index: 0, blocked: true });

    await chat.retry(chat.getState().messages.at(-1)!.id, "en");
    expect(progress()).toMatchObject({ index: 1, blocked: false });
  });

  it("a confirmação feita no card leva à mesa, e a decisão do analista encerra", async () => {
    const { api, chat, runner, progress, settle } = await started("review");
    api.sendMessage.mockResolvedValueOnce(signedIn({ proposed_action: PROPOSAL }));
    runner.sendStep("en");
    await settle();
    expect(progress()?.step?.kind).toBe("confirm");

    api.resolveAction.mockResolvedValueOnce(signedIn({ decision: PENDING }));
    await chat.resolveAction("confirm", "Confirm", "en");
    expect(progress()?.step).toMatchObject({ kind: "visit", path: "/review" });

    api.sendMessage.mockResolvedValueOnce(
      signedIn({ decision: { ...PENDING, decided_by: "analyst" } })
    );
    await chat.send("any news?", "en");
    expect(progress()?.step).toBeNull();
  });

  it("quem desiste da proposta volta ao pedido, e não a um passo sem botão", async () => {
    const { api, chat, runner, progress, settle } = await started("review");
    api.sendMessage.mockResolvedValueOnce(signedIn({ proposed_action: PROPOSAL }));
    runner.sendStep("en");
    await settle();
    await chat.resolveAction("reject", "Not now", "en");
    expect(progress()).toMatchObject({ index: 0, blocked: false });
  });

  it("o que o visitante decidiu antes do passo não conta como resposta dele", async () => {
    const { api, chat, runner, progress, settle } = await started("review");
    api.sendMessage.mockResolvedValueOnce(
      signedIn({ decision: { ...PENDING, decided_by: "analyst" } })
    );
    await chat.send("quero 9 mil", "en");
    api.sendMessage.mockResolvedValueOnce(signedIn({ proposed_action: PROPOSAL }));
    runner.sendStep("en");
    await settle();
    await chat.resolveAction("reject", "Not now", "en");
    // Desistiu desta proposta: volta ao pedido, em vez de dizer que ele está com o analista.
    expect(progress()).toMatchObject({ index: 0, blocked: false });
  });

  it("um servidor que manda o pedido direto para análise também leva à mesa", async () => {
    const { api, runner, progress, settle } = await started("review");
    api.sendMessage.mockResolvedValueOnce(signedIn({ decision: PENDING }));
    runner.sendStep("en");
    await settle();
    expect(progress()?.step?.kind).toBe("visit");
  });

  it.each([
    ["nenhuma decisão", null],
    ["outra decisão", { ...PENDING, outcome: "denied" } as Decision],
  ])("com %s, não há prova de que o pedido espera, e o roteiro não vai à mesa", async (_, decision) => {
    const { api, runner, progress, settle } = await started("review");
    api.sendMessage.mockResolvedValueOnce(signedIn({ decision }));
    runner.sendStep("en");
    await settle();
    expect(progress()).toMatchObject({ index: 0, blocked: false });
  });

  it("encerrar o atendimento encerra o roteiro", async () => {
    const { chat, runner, progress } = await started("denial");
    await chat.restart("en");
    expect(runner.getState().active).toBeNull();
    expect(progress()).toBeNull();
  });
});
