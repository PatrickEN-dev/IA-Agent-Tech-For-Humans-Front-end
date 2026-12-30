import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POLL_MS, useLiveConversation } from "./useLiveConversation";

let visibility: DocumentVisibilityState = "visible";

beforeEach(() => {
  vi.useFakeTimers();
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

async function show(state: DocumentVisibilityState) {
  visibility = state;
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
}

describe("consulta periódica", () => {
  it("pergunta na hora e a cada intervalo, e para quando não há mais o que esperar", async () => {
    const check = vi.fn(async () => true);
    const { rerender } = renderHook(({ session }) => useLiveConversation(session, check), {
      initialProps: { session: "S1" as string | null },
    });
    await wait(0);
    expect(check).toHaveBeenCalledTimes(1);
    await wait(2 * POLL_MS);
    expect(check).toHaveBeenCalledTimes(3);

    rerender({ session: null });
    await wait(3 * POLL_MS);
    expect(check).toHaveBeenCalledTimes(3);
  });

  it("com a aba escondida não pergunta, e ao voltar pergunta sem esperar", async () => {
    visibility = "hidden";
    const check = vi.fn(async () => true);
    renderHook(() => useLiveConversation("S1", check));
    await wait(3 * POLL_MS);
    expect(check).not.toHaveBeenCalled();
    await show("visible");
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("uma sessão que acabou encerra as perguntas, e uma nova recomeça", async () => {
    const check = vi.fn(async () => false);
    const { rerender } = renderHook(({ session }) => useLiveConversation(session, check), {
      initialProps: { session: "S1" },
    });
    await wait(3 * POLL_MS);
    expect(check).toHaveBeenCalledTimes(1);

    check.mockResolvedValue(true);
    rerender({ session: "S2" });
    await wait(POLL_MS);
    expect(check).toHaveBeenCalledTimes(3);
  });

  it("não faz uma pergunta por cima de outra que ainda não voltou", async () => {
    const check = vi.fn(() => new Promise<boolean>(() => {}));
    renderHook(() => useLiveConversation("S1", check));
    await wait(3 * POLL_MS);
    expect(check).toHaveBeenCalledTimes(1);
  });
});
