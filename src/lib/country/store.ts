import type { Country, Locale } from "@/types/api";
import { DEFAULT_COUNTRY, isCountry } from "./table";

const COUNTRY_KEY = "chat_country";
const PARAM = "country";

/** Onde a escolha desta aba sobrevive a uma recarga e à troca de idioma. */
export interface ChoiceStorage {
  get(): Country | null;
  set(country: Country): void;
}

/** Um teste, ou um navegador que não guarda nada: vale o país do idioma. */
export const NO_CHOICE: ChoiceStorage = { get: () => null, set: () => {} };

export interface CountryState {
  /** O que o visitante escolheu nesta aba, no endereço ou no controle da primeira tela. */
  picked: Country | null;
  /** O que a API disse da conversa em curso. Manda sobre a escolha: a conta tem o país dela. */
  told: Country | null;
  /** Se a API conhece países. `null` antes da primeira resposta; `false` é um back-end antigo. */
  supported: boolean | null;
}

export const NOTHING_KNOWN: CountryState = { picked: null, told: null, supported: null };

/**
 * O país da tela, fora do React pelo mesmo motivo que a conversa: trocar de idioma desmonta tudo.
 *
 * O país é da conta, e o idioma é da tela. O idioma só sugere onde começar, até alguém escolher.
 */
export class CountryStore {
  private state = NOTHING_KNOWN;
  private loaded = false;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly storage: ChoiceStorage) {}

  readonly getState = (): CountryState => {
    // Na primeira leitura, e não ao carregar o módulo: no servidor não há endereço nem aba.
    if (!this.loaded) {
      this.loaded = true;
      this.state = { ...this.state, picked: this.storage.get() };
    }
    return this.state;
  };

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** O país que a tela mostra agora, e que vai em cada chamada. */
  current(locale: Locale): Country {
    return this.getState().told ?? this.wanted(locale);
  }

  /** O país em que uma conversa nova abriria. Na porta, se difere do atual, é hora de abrir outra. */
  wanted(locale: Locale): Country {
    const { picked, supported } = this.getState();
    if (supported === false) return "BR";
    return picked ?? DEFAULT_COUNTRY[locale];
  }

  /** O controle da primeira tela. Quem chama abre em seguida uma conversa nova, sem despedida. */
  pick(country: Country): void {
    this.storage.set(country);
    this.update({ picked: country, told: null });
  }

  /**
   * O `country` de cada resposta com o estado da sessão. Sem ele o back-end é antigo, e só conhece
   * o Brasil: o controle some e a tela em inglês funciona como antes.
   */
  hear(country: Country | undefined): void {
    this.update({ told: country ?? "BR", supported: country !== undefined });
  }

  /** A conversa terminou. A próxima começa no país escolhido, e não no da conta que saiu. */
  forget(): void {
    this.update({ told: null });
  }

  private update(changes: Partial<CountryState>): void {
    const before = this.getState();
    this.state = { ...before, ...changes };
    const same = (Object.keys(changes) as (keyof CountryState)[]).every(
      (key) => before[key] === this.state[key]
    );
    if (!same) this.listeners.forEach((listener) => listener());
  }
}

function fromAddress(): Country | null {
  const asked = new URLSearchParams(window.location.search).get(PARAM)?.toUpperCase();
  return isCountry(asked) ? asked : null;
}

/** Tira o país do endereço: ele mandaria de novo na próxima recarga, por cima da nova escolha. */
function clearAddress(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(PARAM)) return;
  url.searchParams.delete(PARAM);
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}

export const tabStorage: ChoiceStorage = {
  get() {
    const asked = fromAddress();
    try {
      // Os links que trocam o idioma perdem os parâmetros do endereço, então ele é guardado já.
      if (asked) sessionStorage.setItem(COUNTRY_KEY, asked);
      const saved = asked ?? sessionStorage.getItem(COUNTRY_KEY);
      return isCountry(saved) ? saved : null;
    } catch {
      return asked;
    }
  },
  set(country) {
    clearAddress();
    try {
      sessionStorage.setItem(COUNTRY_KEY, country);
    } catch {
      // Armazenamento bloqueado: a escolha vale até a próxima recarga.
    }
  },
};

/** Um por aba, como a conversa (ver useChat). */
export const countryStore = new CountryStore(tabStorage);
