import { isFields } from "@/lib/fields";

/**
 * Cliente HTTP do app: um `fetch` com prazo, cancelamento e erro tipado.
 *
 * O app faz meia dúzia de chamadas JSON para a própria origem. Uma biblioteca inteira para
 * isso só acrescentava dependência para atualizar; o que o `fetch` não dá de graça (prazo e
 * um erro que diga o que aconteceu) cabe aqui.
 */

export type HttpErrorKind = "aborted" | "timeout" | "network" | "http" | "invalid_response";

export class HttpError extends Error {
  constructor(
    readonly kind: HttpErrorKind,
    readonly status: number | null = null,
    /** Como veio (ver readErrorDetail). */
    readonly detail: unknown = undefined,
    /** Do cabeçalho Retry-After, quando o servidor diz quanto esperar. */
    readonly retryAfterSeconds: number | null = null
  ) {
    super(`HTTP ${kind}${status ? ` ${status}` : ""}`);
    this.name = "HttpError";
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs: number;
  /** Cancelamento de quem chama (ex.: o cliente reiniciou o atendimento). */
  signal?: AbortSignal;
  /** Deixa a chamada terminar mesmo que a página feche ou a conversa mude. */
  keepalive?: boolean;
}

function readRetryAfter(response: Response): number | null {
  // O cabeçalho também pode ser uma data; só o número de segundos interessa aqui.
  const seconds = Number(response.headers.get("Retry-After"));
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null;
}

/**
 * O FastAPI devolve `detail` como texto em alguns erros, como `{code, message}` nos de negócio e
 * como lista nos de validação (422). Quem lê confere a forma.
 */
async function readErrorDetail(response: Response): Promise<unknown> {
  try {
    const body: unknown = await response.json();
    return isFields(body) ? body.detail : undefined;
  } catch {
    // Proxy fora do ar devolve HTML: o status já diz o suficiente.
    return undefined;
  }
}

export async function requestJson<T>(url: string, options: RequestOptions): Promise<T> {
  const { method = "GET", body, headers, timeoutMs, signal, keepalive } = options;

  // `AbortSignal.any` resolveria isto em uma linha, mas não existe no Safari 16.4, que
  // ainda está na lista de navegadores suportados pelo Next.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forwardAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", forwardAbort, { once: true });

  const failure = (fallback: HttpErrorKind, status: number | null = null) => {
    if (timedOut) return new HttpError("timeout");
    if (signal?.aborted) return new HttpError("aborted");
    return new HttpError(fallback, status);
  };

  try {
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
        keepalive,
      });
    } catch {
      throw failure("network");
    }

    if (!response.ok) {
      const detail = await readErrorDetail(response);
      if (timedOut || signal?.aborted) throw failure("network");
      throw new HttpError("http", response.status, detail, readRetryAfter(response));
    }

    // Apagar e revogar respondem sem corpo.
    if (response.status === 204) return undefined as T;

    // O prazo cobre também a leitura do corpo: cabeçalho rápido com corpo parado trava igual.
    try {
      return (await response.json()) as T;
    } catch {
      throw failure("invalid_response", response.status);
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}
