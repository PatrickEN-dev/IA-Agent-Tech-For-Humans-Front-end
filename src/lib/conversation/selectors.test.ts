import { describe, expect, it } from "vitest";
import type { AssistantMessage, UserMessage } from "@/types/chat";
import { isAtTheDoor } from "./selectors";
import { INITIAL_STATE, type ConversationState } from "./state";

const door = (changes: Partial<ConversationState>) => isAtTheDoor({ ...INITIAL_STATE, ...changes });
const session = (changes: Partial<ConversationState["session"]>) => ({
  ...INITIAL_STATE.session,
  state: "collecting_cpf" as const,
  ...changes,
});
const WELCOME = { role: "assistant" } as AssistantMessage;
const TYPED = { role: "user" } as UserMessage;

describe("tela inicial", () => {
  it("aparece antes de o servidor responder, e continua se ele não responder", () => {
    expect(door({ phase: "connecting" })).toBe(true);
    expect(door({ phase: "failed" })).toBe(true);
    expect(door({ phase: "ready", session: session({}), messages: [WELCOME] })).toBe(true);
  });

  it("dá lugar à conversa depois da primeira mensagem ou do login", () => {
    expect(door({ phase: "ready", session: session({}), messages: [WELCOME, TYPED] })).toBe(false);
    expect(door({ phase: "ready", session: session({ authenticated: true }) })).toBe(false);
    expect(door({ phase: "ready", session: session({ state: "goodbye" }) })).toBe(false);
  });

  it("não aparece no meio de uma recarga, nem fora do modo demo", () => {
    expect(door({ phase: "connecting", resuming: true })).toBe(false);
    expect(door({ phase: "failed", resuming: true })).toBe(false);
    expect(door({ phase: "ready", session: session({}), demoStatus: "off" })).toBe(false);
  });
});
