import { vi } from "vitest";
import type { Click, ClickStorage } from "@/lib/conversation/clicks";
import { ConversationStore, type SessionIdStorage } from "@/lib/conversation/store";
import { CountryStore, type ChoiceStorage } from "@/lib/country/store";
import type { ChatApi } from "@/services/api.service";
import type { Country } from "@/types/api";
import { chatResponse } from "./builders";

/** A API do chat sem rede. Cada chamada responde o básico, e o teste troca só o que lhe interessa. */
export function fakeChatApi(answers: Partial<ChatApi> = {}) {
  const reply = async () => chatResponse();
  return {
    init: vi.fn<ChatApi["init"]>(answers.init ?? reply),
    resume: vi.fn<ChatApi["resume"]>(answers.resume ?? (async () => null)),
    sendMessage: vi.fn<ChatApi["sendMessage"]>(answers.sendMessage ?? reply),
    resolveAction: vi.fn<ChatApi["resolveAction"]>(answers.resolveAction ?? reply),
    demoLogin: vi.fn<ChatApi["demoLogin"]>(answers.demoLogin ?? reply),
    demoReset: vi.fn<ChatApi["demoReset"]>(answers.demoReset ?? reply),
    getPersonas: vi.fn<ChatApi["getPersonas"]>(answers.getPersonas ?? (async () => null)),
  };
}

/** O id da sessão que sobrevive ao recarregar, só que na memória. */
export function memoryStorage(
  initial: string | null = null
): SessionIdStorage & { value: string | null } {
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

/** Os cliques em Confirmar e Agora não, também na memória. */
export function memoryClicks(): ClickStorage & { value: Click[] } {
  return {
    value: [],
    get() {
      return this.value;
    },
    set(clicks) {
      this.value = clicks;
    },
  };
}

/** O país escolhido nesta aba, também na memória. */
export function memoryChoice(initial: Country | null = null): ChoiceStorage {
  let choice = initial;
  return { get: () => choice, set: (country) => void (choice = country) };
}

/** Promessa que o teste resolve quando quiser: é assim que se segura uma resposta no ar. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** Um store com respostas de um atendimento qualquer. Vale para os testes de abrir e de conversar. */
export function openStore(savedId: string | null = null) {
  const api = fakeChatApi({
    // A sessão nasce no país pedido, como na API.
    init: async ({ country }) =>
      chatResponse({ session_id: "S1", country, currency: country === "US" ? "USD" : "BRL" }),
    sendMessage: async () => chatResponse({ session_id: "S1", message: "Resposta" }),
    resolveAction: async () => chatResponse({ session_id: "S1", message: "Feito" }),
    demoLogin: async () =>
      chatResponse({ session_id: "S-MARIA", authenticated: true, user_name: "Maria" }),
    demoReset: async () =>
      chatResponse({ session_id: "S-MARIA", message: "Tudo de volta ao começo", authenticated: true }),
  });
  const storage = memoryStorage(savedId);
  const clicks = memoryClicks();
  const countries = new CountryStore(memoryChoice());
  const store = new ConversationStore(api, storage, clicks, countries);
  const texts = () => store.getState().messages.map((message) => message.content);
  return { api, storage, clicks, countries, store, texts };
}
