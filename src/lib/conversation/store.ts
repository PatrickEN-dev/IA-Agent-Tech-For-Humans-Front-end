import { HttpError } from "@/lib/http";
import type { ChatApi } from "@/services/api.service";
import type {
  ActionDecision,
  ChatResponse,
  Decision,
  DemoPersonasResponse,
  Locale,
  SessionSnapshot,
} from "@/types/api";
import type { UserMessage } from "@/types/chat";
import { NO_CLICKS, withClicks, type Click, type ClickStorage } from "./clicks";
import { describeFailure, isUnreachable, type Failure } from "./failure";
import { insist } from "./insist";
import { mergeSnapshot } from "./merge";
import { isAtTheDoor } from "./selectors";
import { INITIAL_STATE, NO_SESSION, type ConversationState } from "./state";
import { answerFrom, messagesFrom, newId, sessionFrom } from "./turns";

/** Depois disso sem resposta, avisamos que o servidor pode estar acordando. */
const SLOW_AFTER_MS = 4000;

/** Um Retry-After absurdo não pode calar a consulta em segundo plano para sempre. */
const LONGEST_QUIET_MS = 5 * 60_000;

/** Onde o id da sessão sobrevive a uma recarga. */
export interface SessionIdStorage {
  get(): string | null;
  set(sessionId: string | null): void;
}

type Outcome<T> = { ok: true; value: T } | { ok: false; failure: Failure };

/**
 * A conversa, fora do React.
 *
 * Trocar de idioma muda de rota e desmonta a árvore inteira; se a conversa morasse em um
 * componente, morreria junto. Aqui ela vive enquanto a aba viver, e o id da sessão guardado no
 * navegador cobre a recarga.
 *
 * Encerrar é definitivo: cada atendimento tem um número (`epoch`) e um sinal de cancelamento.
 * Uma resposta que chega depois do fim não toca nem na tela nem no que está guardado.
 */
export class ConversationStore {
  /**
   * O que está escrito no campo e ainda não foi enviado. Fica aqui para sobreviver à troca de
   * idioma, e fora do estado porque uma tecla não precisa redesenhar a conversa.
   */
  draft = "";

  private state = INITIAL_STATE;
  private readonly listeners = new Set<() => void>();
  private epoch = 0;
  /** Quantas chamadas do atendimento já saíram, para saber se uma resposta foi ultrapassada. */
  private requests = 0;
  private abort = new AbortController();
  private opening = false;
  private demoLocale: Locale | null = null;
  /** Até quando o servidor pediu para não perguntar de novo (Retry-After). */
  private quietUntil = 0;

  constructor(
    private readonly api: ChatApi,
    private readonly storage: SessionIdStorage,
    private readonly clicks: ClickStorage = NO_CLICKS
  ) {}

  readonly getState = (): ConversationState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  // ------------------------------------------------------------ abrir e encerrar

  /** Retoma a conversa guardada ou abre uma nova. Chamar de novo não abre outra. */
  async start(locale: Locale): Promise<void> {
    if (this.opening || this.state.phase === "ready") return;
    this.opening = true;
    this.update({ phase: "connecting", resuming: this.storage.get() !== null });

    const opened = await this.request((signal) => this.open(locale, signal));
    if (!opened) return;
    this.opening = false;

    if (!opened.ok) {
      // O id guardado continua valendo para uma nova tentativa. Mostrá-lo no estado é o que deixa a
      // tela oferecer também um atendimento novo, se este nunca mais abrir.
      const session = { ...NO_SESSION, session_id: this.storage.get() };
      this.update({ phase: "failed", failure: opened.failure, session });
      return;
    }
    if ("messages" in opened.value) this.applySnapshot(opened.value);
    else this.applyTurn(opened.value);
    this.update({ phase: "ready" });
  }

  /**
   * Encerra o atendimento e abre outro.
   *
   * `farewell` é a despedida no idioma da interface. Ela segue para o servidor sem esperar
   * resposta, para que a sessão termine lá também, e não só neste navegador.
   */
  restart(locale: Locale, farewell?: string): Promise<void> {
    const { session_id: sessionId, state } = this.state.session;

    this.epoch += 1;
    this.abort.abort();
    this.abort = new AbortController();
    this.opening = false;
    this.storage.set(null);
    this.clicks.set([]);

    if (farewell && sessionId && state !== "goodbye") {
      this.api
        .sendMessage(
          { sessionId, message: farewell, clientMessageId: newId(), keepalive: true },
          { locale }
        )
        .catch(() => {
          // Sem rede não há a quem avisar: a sessão expira sozinha no servidor.
        });
    }

    const { demo, demoStatus, browserOnline, ended } = this.state;
    this.update({ ...INITIAL_STATE, demo, demoStatus, browserOnline, ended });
    this.discardDraft();
    return this.start(locale);
  }

  // ------------------------------------------------------------ turnos

  async send(text: string, locale: Locale): Promise<void> {
    const content = text.trim();
    if (!content) return;
    await this.deliver({ content, action: null }, newId(), locale);
  }

  /** Confirma ou recusa a ação proposta. `label` é o texto do botão, que vira a fala do cliente. */
  async resolveAction(decision: ActionDecision, label: string, locale: Locale): Promise<void> {
    const action = this.state.session.proposed_action;
    if (!action) return;
    // Os botões seguem na tela depois de uma falha: o novo clique toma o lugar do que não foi.
    const failed = this.state.messages.find(
      (message) =>
        message.role === "user" && message.status === "failed" && message.action?.id === action.id
    );
    const id = failed?.id ?? newId();
    await this.deliver({ content: label, action: { id: action.id, decision } }, id, locale);
  }

  /** Reenvia uma mensagem que falhou, com o mesmo id: se ela já tinha chegado, nada se repete. */
  async retry(messageId: string, locale: Locale): Promise<void> {
    const failed = this.state.messages.find((message) => message.id === messageId);
    if (failed?.role !== "user" || failed.status !== "failed") return;
    await this.deliver(failed, failed.id, locale);
  }

  /** Devolve se entrou, para quem quer continuar já como a persona. */
  loginAsPersona(personaId: string, locale: Locale): Promise<boolean> {
    const { session_id: sessionId } = this.state.session;
    return this.enter((signal) => this.api.demoLogin({ sessionId, personaId }, { locale, signal }));
  }

  /** Volta a cópia da persona ao começo: limite, score e decisões. */
  async resetDemo(locale: Locale): Promise<void> {
    const { session_id: sessionId } = this.state.session;
    if (sessionId) await this.enter((signal) => this.api.demoReset(sessionId, { locale, signal }));
  }

  /**
   * Busca o que outra pessoa fez nesta sessão: a decisão do analista, a proposta de um agente.
   *
   * Em silêncio: não é um turno do cliente, então nada mostra espera nem erro. Devolve `false` se
   * a sessão não existe mais, para quem chama parar de perguntar.
   */
  async refresh(locale: Locale): Promise<boolean> {
    const { session_id: sessionId } = this.state.session;
    if (!sessionId || this.state.pending || this.state.phase !== "ready") return true;
    // O limite de pedidos é um só para o visitante: insistir aqui gastaria a vez da mensagem dele.
    if (Date.now() < this.quietUntil) return true;

    const asked = this.requests;
    let snapshot: SessionSnapshot | null;
    try {
      snapshot = await this.api.resume(sessionId, { locale, signal: this.abort.signal });
    } catch (error) {
      const seconds = error instanceof HttpError ? error.retryAfterSeconds : null;
      this.quietUntil = Date.now() + Math.min((seconds ?? 0) * 1000, LONGEST_QUIET_MS);
      return true;
    }
    // O cliente enviou algo, saiu, reiniciou ou trocou de conta nesse meio tempo: já é passado. A
    // revisão não bastaria, porque a cópia reiniciada pode contar de novo do zero.
    if (this.requests !== asked) return true;
    if (!snapshot) return false;

    const messages = mergeSnapshot(this.state, snapshot, messagesFrom(snapshot));
    if (messages) this.update({ session: sessionFrom(snapshot), messages });
    return true;
  }

  // ------------------------------------------------------------ arredores

  /**
   * Clientes de demonstração, com o aviso no idioma da interface.
   *
   * Falhar aqui não atrapalha o chat, mas esconde a entrada de quem não tem CPF: vale insistir.
   */
  async loadDemo(locale: Locale): Promise<void> {
    if (this.demoLocale === locale) return;
    this.demoLocale = locale;
    // Trocar de idioma busca a lista de novo, mas a que já está na tela continua valendo.
    if (this.state.demoStatus === "failed") this.update({ demoStatus: "loading" });

    const changed = () => this.demoLocale !== locale;
    let data: DemoPersonasResponse | null;
    try {
      data = await insist(() => this.api.getPersonas({ locale }), changed);
    } catch {
      if (changed()) return;
      this.demoLocale = null;
      if (this.state.demoStatus === "loading") this.update({ demoStatus: "failed" });
      return;
    }
    if (changed()) return;
    if (!data) {
      this.update({ demoStatus: "off" });
      return;
    }
    this.update({
      demoStatus: "ready",
      demo: { personas: data.personas, notice: data.aviso, signupEnabled: data.signup_enabled },
    });
  }

  /** Uma decisão que mudou fora de um turno: foi para análise humana, ou veio em outro idioma. */
  readonly updateDecision = (decision: Decision, decisionLocale: Locale): void => {
    this.update({
      messages: this.state.messages.map((message) =>
        message.role === "assistant" && message.decision?.protocol === decision.protocol
          ? { ...message, decision, decisionLocale }
          : message
      ),
    });
  };

  setBrowserOnline(browserOnline: boolean): void {
    if (browserOnline === this.state.browserOnline) return;
    // A rede voltou: a falha de antes já tem explicação, e a próxima chamada diz se há outra.
    this.update(browserOnline ? { browserOnline, reachable: true } : { browserOnline });
  }

  // ------------------------------------------------------------ interno

  private update(changes: Partial<ConversationState>): void {
    this.state = { ...this.state, ...changes };
    this.listeners.forEach((listener) => listener());
  }

  /** Entrar começa uma conversa limpa: o que outro cliente leu aqui não é deste. */
  private async enter(run: (signal: AbortSignal) => Promise<ChatResponse>): Promise<boolean> {
    if (this.state.pending) return false;
    const result = await this.request(run);
    if (!result) return false;
    if (!result.ok) {
      this.update({ failure: result.failure });
      if (result.failure.reason === "session_ended") this.leaveEndedSession();
      return false;
    }
    // Quem ainda não tinha começado continua dono do que está escrevendo no campo.
    if (!isAtTheDoor(this.state)) this.discardDraft();
    this.update({ messages: [], session: NO_SESSION });
    this.clicks.set([]);
    this.applyTurn(result.value);
    this.update({ phase: "ready" });
    return true;
  }

  private patchMessage(id: string, changes: Partial<UserMessage>): void {
    this.update({
      messages: this.state.messages.map((message) =>
        message.id === id && message.role === "user" ? { ...message, ...changes } : message
      ),
    });
  }

  private applyTurn(response: ChatResponse): void {
    const { session } = this.state;
    const answer = answerFrom(response);
    // A resposta pode já ter chegado pela consulta em segundo plano (ver refresh).
    const messages = this.state.messages.filter((message) => message.id !== answer.id);

    // Reenviar uma mensagem antiga devolve a resposta guardada dela. O texto interessa, mas os
    // botões e a proposta são de um momento que já passou.
    const isPast =
      response.session_id === session.session_id && response.revision < session.revision;
    if (isPast) {
      this.update({ messages: [...messages, { ...answer, proposedAction: null }] });
      return;
    }

    // Sempre o id da resposta: ele muda no login e quando a sessão anterior expirou. Uma sessão em
    // que ninguém entrou nem escreveu não tem o que retomar: guardá-la faria a recarga esperar pelo
    // servidor no lugar de mostrar a tela inicial.
    const hasBegun = response.authenticated || messages.some(({ role }) => role === "user");
    this.storage.set(hasBegun ? response.session_id : null);
    this.update({ session: sessionFrom(response), messages: [...messages, answer] });
  }

  private applySnapshot(snapshot: SessionSnapshot): void {
    this.storage.set(snapshot.session_id);
    const messages = withClicks(messagesFrom(snapshot), this.clicks.get());
    this.update({ session: sessionFrom(snapshot), messages });
  }

  /** O servidor não guarda um clique como fala do cliente, e a recarga o perderia (ver clicks.ts). */
  private rememberClick(message: UserMessage, answerId: string | null): void {
    const { id, content, action, locale } = message;
    const proposal = this.state.session.proposed_action;
    if (!action || !answerId || proposal?.id !== action.id) return;
    const { decision } = action;
    const at = (message.timestamp ?? new Date()).toISOString();
    const click: Click = { answerId, id, content, decision, proposal, locale, at };
    this.clicks.set([...this.clicks.get().filter((other) => other.answerId !== answerId), click]);
  }

  private async deliver(
    draft: Pick<UserMessage, "content" | "action">,
    id: string,
    locale: Locale
  ): Promise<void> {
    const sessionId = this.state.session.session_id;
    if (this.state.pending || !sessionId) return;

    const message: UserMessage = {
      id,
      role: "user",
      content: draft.content,
      action: draft.action,
      timestamp: new Date(),
      locale,
      status: "sending",
      failure: null,
    };
    // Um reenvio vai para o fim da conversa, que é onde a resposta dele vai aparecer.
    this.update({
      messages: [...this.state.messages.filter((other) => other.id !== id), message],
    });

    const { action, content } = draft;
    const result = await this.request((signal) =>
      action
        ? this.api.resolveAction(
            { sessionId, actionId: action.id, decision: action.decision },
            { locale, signal }
          )
        : this.api.sendMessage(
            { sessionId, message: content, clientMessageId: id },
            { locale, signal }
          )
    );
    if (!result) return;

    if (result.ok) {
      this.patchMessage(id, { status: "sent" });
      this.rememberClick(message, result.value.message_id);
      this.applyTurn(result.value);
      return;
    }

    this.patchMessage(id, { status: "failed", failure: result.failure });
    if (result.failure.reason === "session_ended") this.leaveEndedSession();
  }

  /** Nada mais funciona em uma sessão que acabou: a tela de encerramento é a que tem uma saída. */
  private leaveEndedSession(): void {
    this.storage.set(null);
    this.update({ session: { ...NO_SESSION, state: "goodbye" } });
  }

  private discardDraft(): void {
    this.draft = "";
    this.update({ ended: this.state.ended + 1 });
  }

  private open(locale: Locale, signal: AbortSignal): Promise<ChatResponse | SessionSnapshot> {
    const openOnce = async () => {
      const savedId = this.storage.get();
      const snapshot = savedId && (await this.api.resume(savedId, { locale, signal }));
      return snapshot || this.api.init({ locale, signal });
    };
    return insist(openOnce, () => signal.aborted);
  }

  /** Executa uma chamada do atendimento atual. Devolve `null` se ele acabou no meio do caminho. */
  private async request<T>(run: (signal: AbortSignal) => Promise<T>): Promise<Outcome<T> | null> {
    const epoch = this.epoch;
    this.requests += 1;
    const isCurrent = () => epoch === this.epoch;

    this.update({ pending: true, slow: false, waitingSince: Date.now(), failure: null });
    const slowTimer = setTimeout(() => {
      if (isCurrent()) this.update({ slow: true });
    }, SLOW_AFTER_MS);

    try {
      const value = await run(this.abort.signal);
      if (!isCurrent()) return null;
      this.update({ pending: false, slow: false, reachable: true });
      return { ok: true, value };
    } catch (error) {
      if (!isCurrent()) return null;
      const failure = describeFailure(error);
      this.update({ pending: false, slow: false, reachable: !isUnreachable(failure) });
      return { ok: false, failure };
    } finally {
      clearTimeout(slowTimer);
    }
  }
}
