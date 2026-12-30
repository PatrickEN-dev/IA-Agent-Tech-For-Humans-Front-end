import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatMessage } from "@/types/chat";
import { useFollowConversation } from "./useFollowConversation";

/** O jsdom não tem layout. As medidas são ditas aqui, na ordem em que o navegador as muda. */
const box = { scrollHeight: 0, clientHeight: 500, scrollTop: 0 };
const scrollTo = vi.fn();

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  for (const name of ["scrollHeight", "clientHeight", "scrollTop"] as const) {
    vi.spyOn(HTMLElement.prototype, name, "get").mockImplementation(() => box[name]);
  }
  HTMLElement.prototype.scrollTo = scrollTo as never;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const message = (id: string, role: "user" | "assistant") =>
  ({ id, role, content: id }) as unknown as ChatMessage;

function List({ messages, pending = false }: { messages: ChatMessage[]; pending?: boolean }) {
  const { listRef, handleScroll, isAway } = useFollowConversation({ messages, pending, slow: false });
  return (
    <>
      <div ref={listRef} role="log" onScroll={handleScroll} />
      {isAway && <button type="button" />}
    </>
  );
}

/** Põe a rolagem em um lugar e avisa, como o navegador faz um quadro depois. */
const scrolled = (top: number) => {
  box.scrollTop = top;
  fireEvent.scroll(screen.getByRole("log"));
};

describe("quem acompanha a conversa", () => {
  const before = [message("a1", "assistant"), message("u1", "user")];

  it("não passa por quem subiu quando a lista encolhe junto com a resposta que chega", () => {
    box.scrollHeight = 1500;
    const { rerender } = render(<List messages={before} pending />);
    scrolled(1000);

    // O "Digitando" saiu e puxou a rolagem para 900. A resposta longa já entrou quando o aviso chega.
    box.scrollTop = 900;
    box.scrollHeight = 2600;
    rerender(<List messages={[...before, message("a2", "assistant")]} />);
    scrolled(900);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("passa a estar longe quando sobe de verdade, e a resposta seguinte não o puxa", () => {
    box.scrollHeight = 2600;
    const { rerender } = render(<List messages={before} />);
    scrolled(2100);
    scrolled(1200);
    expect(screen.getByRole("button")).toBeInTheDocument();

    scrollTo.mockClear();
    rerender(<List messages={[...before, message("a2", "assistant")]} />);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
