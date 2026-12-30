import { act, renderHook, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { accountApi } from "@/services/people.service";
import { snapshot } from "@/test/builders";
import type { AgentAccess } from "@/types/api";
import { useAgentAccess } from "./useAgentAccess";

const ACTIVE: AgentAccess = {
  url: "https://x/mcp",
  scopes: ["read"],
  max_amount: 5000,
  suggested_max: 15000,
  expires_at: "2026-12-30T18:00:00Z",
  calls: [],
};
const INACTIVE: AgentAccess = { ...ACTIVE, max_amount: null, expires_at: null };

const read = vi.spyOn(accountApi, "getAgentAccess");
const create = vi.spyOn(accountApi, "createAgentAccess");
const revoke = vi.spyOn(accountApi, "revokeAgentAccess");

beforeEach(() => {
  read.mockResolvedValue(INACTIVE);
  create.mockResolvedValue({ ...ACTIVE, token: "t0k" });
  revoke.mockResolvedValue();
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale="en" messages={{}}>
    {children}
  </NextIntlClientProvider>
);

function renderAccess() {
  const session = (id: string) => snapshot({ session_id: id, account: "sandbox" });
  return renderHook(({ id }) => useAgentAccess(session(id)), {
    wrapper,
    initialProps: { id: "S1" },
  });
}

async function setup() {
  const hook = renderAccess();
  await waitFor(() => expect(hook.result.current.access).not.toBeNull());
  return hook;
}

/** Uma resposta que o teste solta quando quiser. */
function held<T>() {
  let release!: (value: T) => void;
  const promise = new Promise<T>((resolve) => (release = resolve));
  return { promise, release };
}

describe("acesso de um agente", () => {
  it("revogar vale na hora, mesmo que a consulta seguinte falhe", async () => {
    const { result } = await setup();
    await act(() => result.current.create(5000));
    expect(result.current).toMatchObject({ active: true, token: "t0k" });

    read.mockRejectedValue(new HttpError("network"));
    await act(() => result.current.revoke());
    expect(result.current).toMatchObject({ active: false, token: null, failure: null });
  });

  it("uma consulta que saiu antes da revogação não traz o acesso de volta", async () => {
    const { result } = await setup();
    await act(() => result.current.create(5000));
    const old = held<AgentAccess | null>();
    read.mockReturnValueOnce(old.promise);
    let asking!: Promise<void>;
    act(() => void (asking = result.current.reload()));
    await act(() => result.current.revoke());
    await act(async () => {
      old.release(ACTIVE);
      await asking;
    });
    expect(result.current.active).toBe(false);
  });

  it("o acesso e o token de uma sessão não aparecem em outra", async () => {
    const { result, rerender } = await setup();
    const slow = held<AgentAccess>();
    create.mockReturnValueOnce(slow.promise);
    let creating!: Promise<void>;
    act(() => void (creating = result.current.create(5000)));
    rerender({ id: "S2" });
    await waitFor(() => expect(result.current.access).not.toBeNull());
    await act(async () => {
      slow.release({ ...ACTIVE, token: "da-S1" });
      await creating;
    });
    expect(result.current).toMatchObject({ access: INACTIVE, active: false, token: null });
  });

  it("uma consulta tardia da sessão antiga não atrapalha a da nova", async () => {
    const { result, rerender } = await setup();
    const oldReload = result.current.reload;
    const fresh = held<AgentAccess | null>();
    read.mockReturnValueOnce(fresh.promise);
    rerender({ id: "S2" });
    read.mockResolvedValueOnce(null);
    await act(() => oldReload());
    await act(async () => fresh.release(ACTIVE));
    expect(result.current.active).toBe(true);
  });

  it("na hora em que vence, pergunta de novo e deixa de valer", async () => {
    vi.useFakeTimers();
    const expires_at = new Date(Date.now() + 60_000).toISOString();
    read.mockResolvedValueOnce({ ...ACTIVE, expires_at });
    const { result } = renderAccess();
    await act(() => vi.advanceTimersByTimeAsync(59_000));
    expect(result.current.active).toBe(true);
    expect(read).toHaveBeenCalledTimes(1);

    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(read).toHaveBeenCalledTimes(2);
    expect(result.current.active).toBe(false);
  });

  it("uma falha ao criar explica o motivo e não inventa um acesso", async () => {
    const { result } = await setup();
    create.mockRejectedValueOnce(new HttpError("http", 503));
    await act(() => result.current.create(5000));
    expect(result.current).toMatchObject({ active: false, failure: { reason: "starting" } });
  });
});
