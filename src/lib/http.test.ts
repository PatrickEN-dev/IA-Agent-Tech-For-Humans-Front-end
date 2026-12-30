import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError, requestJson } from "./http";

const fetchMock = vi.fn<typeof fetch>();

/** `fetch` que só termina quando o sinal é cancelado, como uma conexão parada. */
function hangUntilAborted(): typeof fetch {
  return (_url, init) =>
    new Promise((_resolve, reject) => {
      const signal = init!.signal!;
      const fail = () => reject(new DOMException("aborted", "AbortError"));
      if (signal.aborted) fail();
      signal.addEventListener("abort", fail);
    });
}

async function captureError(promise: Promise<unknown>): Promise<HttpError> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason
  );
  expect(error).toBeInstanceOf(HttpError);
  return error as HttpError;
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("requestJson", () => {
  it("envia JSON só quando há corpo e devolve a resposta lida", async () => {
    fetchMock.mockImplementation(async () => Response.json({ ok: true }));

    await expect(
      requestJson("/api/x", { method: "POST", body: { a: 1 }, timeoutMs: 1000 })
    ).resolves.toEqual({ ok: true });
    await requestJson("/api/x", { headers: { "X-Session-Id": "s" }, timeoutMs: 1000 });

    const [post, get] = fetchMock.mock.calls.map(([, init]) => init!);
    expect(post).toMatchObject({
      method: "POST",
      body: '{"a":1}',
      headers: { "Content-Type": "application/json" },
    });
    expect(get.body).toBeUndefined();
    expect(get.headers).toEqual({ "X-Session-Id": "s" });
  });

  it("guarda o status e o detalhe de um erro HTTP", async () => {
    fetchMock.mockResolvedValue(Response.json({ detail: "Já decidido" }, { status: 409 }));
    const error = await captureError(requestJson("/api/x", { timeoutMs: 1000 }));
    expect(error).toMatchObject({ kind: "http", status: 409, detail: "Já decidido" });
  });

  it.each(["null", "[]", "5", "{}", "", "<html>"])("um erro com o corpo %j não tem detalhe", async (body) => {
    fetchMock.mockResolvedValue(new Response(body, { status: 502 }));
    const error = await captureError(requestJson("/api/x", { timeoutMs: 1000 }));
    expect(error).toMatchObject({ kind: "http", status: 502, detail: undefined });
  });

  it("um erro com corpo que não é JSON (página do proxy) mantém o status", async () => {
    fetchMock.mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 }));
    const error = await captureError(requestJson("/api/x", { timeoutMs: 1000 }));
    expect(error).toMatchObject({ kind: "http", status: 502, detail: undefined });
  });

  it("um 200 que não é JSON vira erro, não uma mensagem vazia no chat", async () => {
    fetchMock.mockResolvedValue(new Response("<html></html>", { status: 200 }));
    const error = await captureError(requestJson("/api/x", { timeoutMs: 1000 }));
    expect(error.kind).toBe("invalid_response");
  });

  it("falha de rede é diferente de prazo estourado", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    expect((await captureError(requestJson("/api/x", { timeoutMs: 1000 }))).kind).toBe("network");

    vi.useFakeTimers();
    fetchMock.mockImplementation(hangUntilAborted());
    const pending = captureError(requestJson("/api/x", { timeoutMs: 1000 }));
    await vi.advanceTimersByTimeAsync(1000);
    expect((await pending).kind).toBe("timeout");
  });

  it("o prazo também vale para um corpo que nunca termina", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(async (_url, init) => {
      const body = new ReadableStream({
        start(controller) {
          init!.signal!.addEventListener("abort", () => controller.error(new Error("aborted")));
        },
      });
      return new Response(body, { status: 200 });
    });
    const pending = captureError(requestJson("/api/x", { timeoutMs: 1000 }));
    await vi.advanceTimersByTimeAsync(1000);
    expect((await pending).kind).toBe("timeout");
  });

  it.each([
    ["antes da chamada", true],
    ["durante a chamada", false],
  ])("cancelar %s vira 'aborted'", async (_when, before) => {
    fetchMock.mockImplementation(hangUntilAborted());
    const controller = new AbortController();
    if (before) controller.abort();
    const pending = captureError(
      requestJson("/api/x", { timeoutMs: 1000, signal: controller.signal })
    );
    controller.abort();
    expect((await pending).kind).toBe("aborted");
  });
});
