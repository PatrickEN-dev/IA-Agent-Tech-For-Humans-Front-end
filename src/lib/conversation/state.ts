import type { ConversationStatus, DemoPersona } from "@/types/api";
import type { ChatMessage } from "@/types/chat";
import type { Failure } from "./failure";

/** O que a tela sabe sobre a conversa. Quem muda isto é o ConversationStore. */

export interface DemoOptions {
  personas: DemoPersona[];
  /** Os dados são fictícios. Só deixa de valer quando a API responde que não é uma demonstração. */
  enabled: boolean;
  signupEnabled: boolean;
}

/** O que a interface sabe sobre a sessão, já sem o texto da conversa. */
export type SessionView = Omit<ConversationStatus, "session_id"> & { session_id: string | null };

export interface ConversationState {
  phase: "connecting" | "ready" | "failed";
  /** Há uma resposta a caminho. */
  pending: boolean;
  /** A resposta passou do tempo normal de espera. */
  slow: boolean;
  /** Quando começou a espera em curso, em milissegundos. */
  waitingSince: number | null;
  /** Se a última chamada chegou ao servidor. */
  reachable: boolean;
  browserOnline: boolean;
  session: SessionView;
  messages: ChatMessage[];
  /** Falha que não pertence a uma mensagem: abrir a conversa ou entrar como persona. */
  failure: Failure | null;
  demo: DemoOptions;
  /** `off` é um back-end fora do modo demo; `failed`, um que não respondeu. */
  demoStatus: "loading" | "ready" | "off" | "failed";
  /** Escrito antes de a conversa abrir. Sai sozinho assim que ela abre. */
  queuedText: string | null;
  /** Há uma conversa guardada sendo retomada, e não uma visita nova. */
  resuming: boolean;
  /**
   * Quantas conversas esta aba já encerrou. Quando muda, o que era do cliente anterior (o texto no
   * campo, o foco em um botão que sumiu) não pode continuar na tela.
   */
  ended: number;
}

export const NO_SESSION: SessionView = {
  session_id: null,
  state: "welcome",
  authenticated: false,
  locale: "pt-BR",
  user_name: null,
  current_agent: "triage",
  available_actions: [],
  expects: null,
  pending_offer: null,
  proposed_action: null,
  revision: 0,
  account: null,
};

export const INITIAL_STATE: ConversationState = {
  phase: "connecting",
  pending: false,
  slow: false,
  waitingSince: null,
  reachable: true,
  browserOnline: true,
  session: NO_SESSION,
  messages: [],
  failure: null,
  demo: { personas: [], enabled: true, signupEnabled: false },
  demoStatus: "loading",
  queuedText: null,
  resuming: false,
  ended: 0,
};
