"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { ChipKey } from "@/components/chat/chips";
import { parseClicks, type ClickStorage } from "@/lib/conversation/clicks";
import { INITIAL_STATE } from "@/lib/conversation/state";
import { ConversationStore, type SessionIdStorage } from "@/lib/conversation/store";
import { useCountry } from "@/lib/country/CountryProvider";
import { countryStore } from "@/lib/country/store";
import { chatApi } from "@/services/api.service";
import type { ActionDecision, Country } from "@/types/api";

const SESSION_KEY = "chat_session_id";
const CLICKS_KEY = "chat_clicks";

// `sessionStorage`, e não `localStorage`: a sessão termina com a aba, e duas abas não se misturam.
const sessionIdStorage: SessionIdStorage = {
  get() {
    try {
      return sessionStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  },
  set(sessionId) {
    try {
      if (sessionId === null) sessionStorage.removeItem(SESSION_KEY);
      else sessionStorage.setItem(SESSION_KEY, sessionId);
    } catch {
      // Navegação privada ou armazenamento bloqueado: a conversa segue só em memória.
    }
  },
};

const clickStorage: ClickStorage = {
  get() {
    try {
      return parseClicks(sessionStorage.getItem(CLICKS_KEY));
    } catch {
      return [];
    }
  },
  set(clicks) {
    try {
      if (clicks.length === 0) sessionStorage.removeItem(CLICKS_KEY);
      else sessionStorage.setItem(CLICKS_KEY, JSON.stringify(clicks));
    } catch {
      // Sem armazenamento a recarga mostra a resposta sem o clique que a pediu.
    }
  },
};

// Um por aba, fora de qualquer componente: ver ConversationStore. No servidor ele nunca muda,
// porque só efeitos o acionam.
export const store = new ConversationStore(
  chatApi,
  sessionIdStorage,
  clickStorage,
  countryStore
);

/** Liga a conversa aos componentes e leva junto o idioma da interface em cada chamada. */
export function useChat() {
  const locale = useLocale();
  const country = useCountry();
  const t = useTranslations("chips");
  const tConfirm = useTranslations("credit.confirm");
  const state = useSyncExternalStore(store.subscribe, store.getState, () => INITIAL_STATE);
  const { phase, session } = state;

  // Trocar de idioma antes de escrever ou entrar pode trocar também de país: quem decide é o store.
  useEffect(() => {
    void store.start(locale);
    // A partir daqui é o estado que diz o que mostrar (ver public/theme.js).
    delete document.documentElement.dataset.resuming;
  }, [locale]);

  // Junto com a abertura, e não depois dela: em um 4G lento, uma chamada esperando a outra adiava
  // uns dois décimos o momento em que dá para entrar como um cliente. Se a abertura falhou, espera a nova
  // tentativa.
  useEffect(() => {
    if (phase !== "failed") void store.loadDemo(locale);
  }, [phase, locale, country]);

  useEffect(() => {
    const sync = () => store.setBrowserOnline(navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  const send = (text: string) => void store.send(text, locale);
  const restart = () => store.restart(locale, t("goodbye.message"));

  return {
    state,
    send,
    /** Botões enviam a frase do catálogo no idioma da tela, que é a que aparece no balão. */
    sendChip: (chip: ChipKey) => send(t(`${chip}.message`)),
    resolveAction: (decision: ActionDecision) => {
      void store.resolveAction(decision, tConfirm(decision), locale);
    },
    updateDecision: store.updateDecision,
    retryMessage: (messageId: string) => void store.retry(messageId, locale),
    retryOpening: () => void store.start(locale),
    /** O controle da primeira tela: abre outra conversa, com os clientes do outro país. */
    chooseCountry: (choice: Country) => void store.chooseCountry(choice, locale),
    retryDemo: () => void store.loadDemo(locale),
    restart: () => void restart(),
    loginAsPersona: (personaId: string) => void store.loginAsPersona(personaId, locale),
    refresh: () => store.refresh(locale),
    resetDemo: () => store.resetDemo(locale),
    /** Depois de apagar a conta não há de quem se despedir: a sessão já não existe no servidor. */
    startAfresh: () => store.restart(locale),
    /** Entra como a persona e já faz o pedido, para quem quer ver um caso sem digitar nada. */
    loginAndAsk: async (personaId: string, request: string) => {
      if (await store.loginAsPersona(personaId, locale)) await store.send(request, locale);
    },
    savedDraft: store.draft,
    saveDraft: (text: string) => {
      store.draft = text;
    },
    startSignup: async () => {
      // Uma sessão encerrada não aceita mais nada, e a de outro cliente não é lugar de cadastro.
      if (session.state === "goodbye" || session.authenticated) await restart();
      send(t("create_account.message"));
    },
  };
}

export type Chat = ReturnType<typeof useChat>;
