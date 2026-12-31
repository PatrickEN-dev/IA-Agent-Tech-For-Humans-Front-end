import type { ConversationState } from "@/lib/conversation/state";
import type { ConversationStore } from "@/lib/conversation/store";
import { openCaseOf } from "@/lib/conversation/merge";
import { isFields } from "@/lib/fields";
import { isSceneId, personaFor, SCENARIOS, type SceneId, type SceneStep } from "@/lib/scenarios";
import type { Locale } from "@/types/api";

export interface SceneState {
  /** Escolhido, à espera de o servidor responder. */
  queued: SceneId | null;
  /** Em andamento, com o cliente do roteiro já identificado. */
  active: SceneId | null;
  /** O último passo mandado, e a mensagem que o levou. */
  sent: { step: number; messageId: string } | null;
}

export const NO_SCENE: SceneState = { queued: null, active: null, sent: null };

/** O que a aba guarda do roteiro. O passo sai da conversa, que o servidor devolve na recarga. */
export type SavedScene = Pick<SceneState, "sent"> & { active: SceneId };

export interface SceneStorage {
  get(): SavedScene | null;
  set(scene: SavedScene | null): void;
}

const NOTHING_SAVED: SceneStorage = { get: () => null, set: () => {} };

/** O que está guardado no navegador pode ser de outra versão do app. */
export function parseSavedScene(saved: string | null): SavedScene | null {
  if (!saved) return null;
  try {
    const scene: unknown = JSON.parse(saved);
    if (!isFields(scene) || typeof scene.active !== "string" || !isSceneId(scene.active)) return null;
    const { active, sent } = scene;
    if (sent === null) return { active, sent };
    if (!isFields(sent) || typeof sent.messageId !== "string") return null;
    const { step, messageId } = sent;
    // Os passos de um roteiro são os mesmos nos dois países: qualquer lista serve para conferir.
    const isStep =
      Number.isInteger(step) && SCENARIOS.BR[active].steps[step as number] !== undefined;
    return isStep ? { active, sent: { step: step as number, messageId } } : null;
  } catch {
    return null;
  }
}

export interface SceneProgress {
  id: SceneId;
  /** A partir de zero. Igual a `total` quando o roteiro acabou. */
  index: number;
  total: number;
  step: SceneStep | null;
  /** Id da resposta que trouxe a conversa até este passo. */
  after: string | null;
  /** O passo ainda não pode ser mandado: há uma resposta a caminho ou uma mensagem que falhou. */
  blocked: boolean;
}

/**
 * Em que passo o roteiro está.
 *
 * Sai da conversa, e não de um contador: o visitante pode confirmar pelo card, desistir, reenviar
 * uma mensagem que falhou ou perguntar outra coisa no meio, e o próximo passo continua certo.
 */
export function progressOf(scene: SceneState, chat: ConversationState): SceneProgress | null {
  if (!scene.active) return null;
  // As frases são as do país da conta, e não as da tela, que pode trocar de idioma no meio.
  const { steps } = SCENARIOS[chat.session.country ?? "BR"][scene.active];

  let index = 0;
  let blocked = chat.pending;
  // Só o que veio depois do passo diz em que pé ele está: o visitante pode ter feito, antes dele,
  // outro pedido por conta própria.
  let since = 0;
  if (scene.sent) {
    const { step, messageId } = scene.sent;
    since = chat.messages.findIndex((other) => other.id === messageId) + 1;
    const message = chat.messages[since - 1];
    const arrived = message?.role !== "user" || message.status === "sent";
    index = arrived ? step + 1 : step;
    blocked ||= !arrived;
  }
  const answers = chat.messages.slice(since).filter((message) => message.role === "assistant");

  // Um pedido que cabe na regra não é um truque: o roteiro espera outra tentativa.
  if (scene.active === "trick" && index === 1 && answers[0]?.proposedAction) index = 0;

  const reviewed = answers.some((answer) => answer.decision?.decided_by === "analyst");
  if (steps[index]?.kind === "confirm" && !chat.session.proposed_action) {
    // Só uma decisão "em análise" prova que há um pedido na mesa. Sem ela o visitante desistiu, ou
    // o servidor não registrou nada, e mandá-lo à mesa mostraria uma fila vazia: ele pede de novo.
    index += reviewed || openCaseOf(answers) !== null ? 1 : -1;
  }
  if (steps[index]?.kind === "visit" && reviewed) index += 1;

  const after = answers[0]?.id ?? null;
  return { id: scene.active, index, total: steps.length, step: steps[index] ?? null, after, blocked };
}

/**
 * Conduz um roteiro por cima da conversa.
 *
 * Mora fora do React pelo mesmo motivo que o ConversationStore: a escolha feita enquanto o servidor
 * acorda precisa sobreviver a uma troca de idioma. Nada anda sozinho além da entrada do cliente:
 * cada mensagem é um clique do visitante.
 */
export class SceneRunner {
  private state = NO_SCENE;
  private readonly listeners = new Set<() => void>();
  private locale: Locale = "pt-BR";
  private signingIn = false;
  /** A primeira conversa pronta desta página já foi vista: só ela pode ser uma recarga. */
  private hasOpened = false;

  constructor(
    private readonly chat: ConversationStore,
    private readonly storage: SceneStorage = NOTHING_SAVED
  ) {
    chat.subscribe(() => this.follow());
  }

  readonly getState = (): SceneState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Começa agora ou, com o servidor dormindo, assim que ele responder. */
  choose(id: SceneId, locale: Locale): void {
    this.locale = locale;
    if (this.signingIn || this.state.queued === id) return;
    this.update({ queued: id });
    this.follow();
  }

  setLocale(locale: Locale): void {
    this.locale = locale;
  }

  /** Manda a mensagem do passo atual, no idioma da tela. */
  sendStep(locale: Locale): void {
    const progress = progressOf(this.state, this.chat.getState());
    if (progress?.step?.kind !== "message" || progress.blocked) return;

    void this.chat.send(progress.step.text[locale], locale);
    const message = this.chat.getState().messages.at(-1);
    if (message?.role === "user") {
      this.update({ sent: { step: progress.index, messageId: message.id } });
    }
  }

  /** O visitante escreveu com as próprias palavras o que o passo pedia: o roteiro segue daí. */
  sendOwn(text: string, locale: Locale): void {
    const progress = progressOf(this.state, this.chat.getState());
    const before = this.chat.getState().messages.at(-1);
    void this.chat.send(text, locale);
    const message = this.chat.getState().messages.at(-1);
    if (progress?.step?.kind !== "message" || message === before || message?.role !== "user") return;
    this.update({ sent: { step: progress.index, messageId: message.id } });
  }

  /** Fecha o roteiro. A conversa continua de onde está. */
  leave(): void {
    this.update({ active: null, sent: null });
  }

  private update(changes: Partial<SceneState>): void {
    this.state = { ...this.state, ...changes };
    const { active, sent } = this.state;
    if ("active" in changes || "sent" in changes) this.storage.set(active && { active, sent });
    this.listeners.forEach((listener) => listener());
  }

  /** Sem isto, recarregar no meio do roteiro deixava a conversa na tela e tirava o próximo passo. */
  private resume(): void {
    this.hasOpened = true;
    const saved = this.storage.get();
    if (!saved) return;
    const { session, messages } = this.chat.getState();
    const isTheSame = !saved.sent || messages.some(({ id }) => id === saved.sent!.messageId);
    // Quem voltou pedindo outro roteiro, ou para uma sessão que venceu, não continua o antigo.
    if (session.authenticated && isTheSame && !this.state.queued) this.update(saved);
    else this.storage.set(null);
  }

  private follow(): void {
    const { phase, pending, demoStatus, session, messages, queuedText } = this.chat.getState();
    if (phase === "ready" && !this.hasOpened) this.resume();
    if (this.state.active && !session.authenticated) this.leave();
    if (!this.state.queued || this.signingIn) return;
    // Quem escreveu enquanto o roteiro esperava preferiu conversar, e entrar apagaria a conversa.
    const last = messages.at(-1);
    const isWriting =
      queuedText !== null ||
      (!session.authenticated && last?.role === "user" && last.status === "sending");
    if (demoStatus === "off" || isWriting) this.update({ queued: null });
    else if (phase === "ready" && demoStatus === "ready" && !pending) void this.signIn();
  }

  private async signIn(): Promise<void> {
    const id = this.state.queued!;
    const persona = personaFor(id, this.chat.getState().demo.personas);
    if (!persona) {
      this.update({ queued: null });
      return;
    }

    this.signingIn = true;
    await this.chat.loginAsPersona(persona.id, this.locale);
    this.signingIn = false;

    // Uma falha fica à vista na tela inicial, e o visitante escolhe de novo.
    const { failure, session } = this.chat.getState();
    const signedIn = failure === null && session.authenticated;
    this.update({ queued: null, active: signedIn ? id : null, sent: null });
  }
}
