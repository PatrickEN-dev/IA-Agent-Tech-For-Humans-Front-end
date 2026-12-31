import { describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { chatResponse, OLD_API, persona } from "@/test/builders";
import { deferred, openStore } from "@/test/chat";
import type { ChatResponse, Country, DemoPersonasResponse } from "@/types/api";

/** O país da conversa: quem decide, quando ele muda, e o que um back-end antigo faz com ele. */

const MONEY = { BR: "BRL", US: "USD" } as const;

/** Uma API que conhece os dois países: a sessão nasce no que foi pedido, e fica nele. */
function openWithCountries() {
  const all = openStore();
  const { api } = all;
  const session = (country: Country, extra: Partial<ChatResponse> = {}) =>
    chatResponse({ session_id: `S-${country}`, country, currency: MONEY[country], ...extra });
  const list = (country: Country): DemoPersonasResponse => ({
    demo_mode: true,
    signup_enabled: true,
    aviso: "",
    personas: [persona({ id: country, country, currency: MONEY[country] })],
  });
  api.init.mockImplementation(async ({ country }) => session(country));
  api.sendMessage.mockImplementation(async (_turn, { country }) => session(country));
  api.demoLogin.mockImplementation(async ({ personaId }) =>
    session(personaId as Country, { authenticated: true, user_name: "Ana" })
  );
  api.getPersonas.mockImplementation(async ({ country }) => list(country));
  return { ...all, session, list };
}

describe("na porta", () => {
  it("trocar de idioma abre o outro país, com os clientes dele e sem perder o que foi escrito", async () => {
    const { api, store, countries } = openWithCountries();
    await Promise.all([store.start("pt-BR"), store.loadDemo("pt-BR")]);
    store.draft = "quero 10 mil";

    await Promise.all([store.start("en"), store.loadDemo("en")]);
    expect(api.init.mock.calls.map(([{ country }]) => country)).toEqual(["BR", "US"]);
    expect(store.getState().session).toMatchObject({ session_id: "S-US", currency: "USD" });
    expect(store.getState().demo.personas.map(({ id }) => id)).toEqual(["US"]);
    expect(countries.current("en")).toBe("US");
    // Ninguém foi atendido: não há despedida, e quem escrevia continua sendo a mesma pessoa.
    expect(api.sendMessage).not.toHaveBeenCalled();
    expect(store.draft).toBe("quero 10 mil");
    expect(store.getState().ended).toBe(0);
  });

  it("os clientes do outro país saem da tela antes de os novos chegarem", async () => {
    const { api, store, list } = openWithCountries();
    await Promise.all([store.start("en"), store.loadDemo("en")]);
    const late = deferred<DemoPersonasResponse>();
    api.getPersonas.mockReturnValueOnce(late.promise);

    void store.chooseCountry("BR", "en");
    const loading = store.loadDemo("en");
    expect(store.getState()).toMatchObject({
      demoStatus: "loading",
      demo: { personas: [], signupEnabled: true },
    });
    late.resolve(list("BR"));
    await loading;
    expect(store.getState().demo.personas).toHaveLength(1);
  });

  it("o controle escolhe, e a partir daí o idioma não muda mais o país", async () => {
    const { api, store } = openWithCountries();
    await store.start("en");
    await store.chooseCountry("BR", "en");
    await store.start("pt-BR");
    await store.start("en");
    expect(api.init.mock.calls.map(([{ country }]) => country)).toEqual(["US", "BR"]);
    // Escolher o que já está escolhido não abre nada.
    await store.chooseCountry("BR", "en");
    expect(api.init).toHaveBeenCalledTimes(2);
  });

  it("trocar enquanto a primeira conversa abre fica com a segunda", async () => {
    const { api, store, session, countries } = openWithCountries();
    const slow = deferred<ChatResponse>();
    api.init.mockReturnValueOnce(slow.promise);
    const first = store.start("pt-BR");
    const second = store.start("en");
    await second;
    slow.resolve(session("BR"));
    await first;
    expect(store.getState().session.country).toBe("US");
    expect(countries.current("en")).toBe("US");
  });

  it("com o servidor acordando, trocar não recomeça a contagem da espera", async () => {
    vi.useFakeTimers();
    const { api, store } = openWithCountries();
    api.init.mockReturnValue(new Promise(() => {}));
    void store.start("pt-BR");
    await vi.advanceTimersByTimeAsync(10_000);
    const { waitingSince } = store.getState();
    void store.start("en");
    expect(api.init).toHaveBeenCalledTimes(2);
    expect(store.getState()).toMatchObject({ phase: "connecting", slow: true, waitingSince });
    vi.useRealTimers();
  });
});

describe("depois que a conversa é de alguém", () => {
  it.each(["escreveu", "entrou"])("quem %s fica no país da conta em qualquer idioma", async (how) => {
    const { api, store, countries } = openWithCountries();
    await store.start("en");
    if (how === "escreveu") await store.send("hello", "en");
    else await store.loginAsPersona("US", "en");

    await store.start("pt-BR");
    await store.chooseCountry("BR", "pt-BR");
    await store.send("oi", "pt-BR");
    expect(api.init).toHaveBeenCalledTimes(1);
    expect(api.sendMessage.mock.lastCall![1]).toMatchObject({ locale: "pt-BR", country: "US" });
    expect(countries.current("pt-BR")).toBe("US");
  });

  it("trocar de idioma com a entrada a caminho não cancela a entrada", async () => {
    const { api, store, session } = openWithCountries();
    await store.start("pt-BR");
    const login = deferred<ChatResponse>();
    api.demoLogin.mockReturnValueOnce(login.promise);
    const entering = store.loginAsPersona("BR", "pt-BR");
    await store.start("en");
    login.resolve(session("BR", { authenticated: true }));
    expect(await entering).toBe(true);
    expect(store.getState().session).toMatchObject({ authenticated: true, country: "BR" });
  });

  it("a conta manda sobre a tela, e a próxima conversa volta ao país da tela", async () => {
    const { api, store, session, countries } = openWithCountries();
    await store.start("en");
    // O CPF de um cliente brasileiro, digitado em uma sessão americana, abre a conta dele em reais.
    api.sendMessage.mockResolvedValueOnce(session("BR", { authenticated: true }));
    await store.send("529.982.247-25", "en");
    expect(countries.current("en")).toBe("BR");

    await store.restart("en", "goodbye");
    expect(api.sendMessage.mock.lastCall![1]).toMatchObject({ country: "BR" });
    expect(api.init.mock.lastCall![0]).toMatchObject({ country: "US" });
    expect(countries.current("en")).toBe("US");
  });

  it("se o servidor esquece a conta, a lista de clientes é a do país da conversa que fica", async () => {
    const { store, api, session } = openWithCountries();
    await Promise.all([store.start("en"), store.loadDemo("en")]);
    api.sendMessage.mockResolvedValueOnce(session("BR", { authenticated: true }));
    await store.send("529.982.247-25", "en");
    // Com alguém dentro a lista não está na tela, e ninguém a busca de novo.
    await store.loadDemo("en");
    expect(api.getPersonas).toHaveBeenCalledTimes(1);

    // Ele reiniciou: a mensagem abre outra conversa no país da anterior, e pede um CPF.
    await store.send("what is my limit?", "en");
    expect(store.getState().session).toMatchObject({ authenticated: false, country: "BR" });
    await vi.waitFor(() =>
      expect(store.getState().demo.personas.map(({ id }) => id)).toEqual(["BR"])
    );
  });

  it("a ordem da data é a da pergunta, e a troca de idioma não mexe nela", async () => {
    const { api, store, session } = openWithCountries();
    await store.start("en");
    api.sendMessage.mockResolvedValueOnce(
      session("US", { state: "collecting_birthdate", expects: "date", date_order: "mdy" })
    );
    await store.send("AG-4827-1936", "en");
    await store.start("pt-BR");
    expect(store.getState().session.date_order).toBe("mdy");
  });
});

describe("com um back-end antigo", () => {
  const OLD: DemoPersonasResponse = {
    demo_mode: true,
    signup_enabled: true,
    aviso: "",
    personas: [persona(OLD_API)],
  };

  it("a tela em inglês mostra o Brasil, sem pedir nada duas vezes", async () => {
    const { api, store, countries } = openStore();
    api.init.mockResolvedValue(chatResponse(OLD_API));
    api.getPersonas.mockResolvedValue(OLD);
    await Promise.all([store.start("en"), store.loadDemo("en")]);
    await store.loadDemo("en");
    expect(countries.current("en")).toBe("BR");
    expect(countries.getState().supported).toBe(false);
    expect(store.getState().demo.personas).toHaveLength(1);

    await store.start("pt-BR");
    expect(api.init).toHaveBeenCalledTimes(1);
    expect(api.getPersonas).toHaveBeenCalledTimes(1);
  });

  it("a lista que chega antes da conversa já diz que os valores são em reais", async () => {
    const { api, store, countries } = openStore();
    api.init.mockReturnValue(new Promise(() => {}));
    api.getPersonas.mockResolvedValue(OLD);
    void store.start("en");
    await store.loadDemo("en");
    expect(countries.current("en")).toBe("BR");
  });

  it("se a API volta à versão anterior com a tela aberta, a lista americana sai junto", async () => {
    const { api, store } = openWithCountries();
    await Promise.all([store.start("en"), store.loadDemo("en")]);
    expect(store.getState().demo.personas.map(({ country }) => country)).toEqual(["US"]);

    // A sessão ficou na memória da API que saiu: a que voltou abre outra, brasileira, sem dizer o país.
    api.sendMessage.mockResolvedValue(chatResponse(OLD_API));
    api.getPersonas.mockResolvedValue(OLD);
    await store.send("what is my limit?", "en");
    await vi.waitFor(() => expect(store.getState().demo.personas).toEqual(OLD.personas));
    await store.loadDemo("en");
    expect(api.getPersonas).toHaveBeenCalledTimes(2);
  });

  it("uma falha não diz nada sobre o back-end", async () => {
    const { api, store, countries } = openStore();
    api.init.mockRejectedValue(new HttpError("http", 429));
    await store.start("en");
    expect(store.getState().phase).toBe("failed");
    expect(countries.getState().supported).toBeNull();
  });
});
