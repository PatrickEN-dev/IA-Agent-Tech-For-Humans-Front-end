import { isIP } from "node:net";

/**
 * O que atravessa o proxy em cada sentido. É uma lista do que passa, e não do que é barrado: um
 * cabeçalho novo do navegador fica de fora até alguém decidir o contrário. Isso inclui os cookies e
 * qualquer X-Proxy-Secret ou X-Client-IP que o visitante tente escrever.
 */
const FROM_BROWSER = ["Content-Type", "Accept-Language", "Authorization", "X-Session-Id"];
const FROM_API = ["Retry-After", "X-Request-ID"];

/**
 * O id vai para os logs da API: um texto livre ali permitiria forjar uma linha, e um só com números
 * e hífens poderia ser um CPF. A regra é a mesma do lado de lá (src/api/middleware.py): um id que ela
 * trocasse por outro deixaria o visitante com um número que não acha nada no log.
 */
const REQUEST_ID = /^(?=.*[A-Za-z])[A-Za-z0-9-]{8,64}$/;

/** Escritos pela própria Vercel, que descarta o que o visitante mandar com o mesmo nome. */
const ADDRESS_HEADERS = ["X-Vercel-Forwarded-For", "X-Real-IP"];

function pick(from: Headers, names: string[]): Headers {
  const picked = new Headers();
  for (const name of names) {
    const value = from.get(name);
    if (value !== null) picked.set(name, value);
  }
  return picked;
}

/** "1.2.3.4:5678" e "[::1]:443" viram só o endereço. O que não for endereço vira `null`. */
function bareAddress(entry: string): string | null {
  const value = entry.trim();
  const address = /^\[([^\]]+)\](?::\d+)?$/.exec(value)?.[1] ?? /^([\d.]+):\d+$/.exec(value)?.[1] ?? value;
  // O Node aceita "fe80::1%eth0", mas a zona só faz sentido dentro da máquina de origem.
  return isIP(address) && !address.includes("%") ? address : null;
}

/** O endereço do visitante, sem porta e sem lista. */
export function visitorAddress(headers: Headers): string | null {
  for (const name of ADDRESS_HEADERS) {
    const address = bareAddress((headers.get(name) ?? "").split(",")[0]);
    if (address) return address;
  }
  return null;
}

/**
 * Os cabeçalhos do pedido à API.
 *
 * O segredo prova à API que o pedido passou por aqui, e só então ela acredita no endereço e conta o
 * limite de uso por visitante. Sem segredo (desenvolvimento local) nenhum dos dois é enviado.
 */
export function requestHeaders(received: Headers, secret: string | undefined): Headers {
  const headers = pick(received, FROM_BROWSER);
  const requestId = received.get("X-Request-ID");
  if (requestId && REQUEST_ID.test(requestId)) headers.set("X-Request-ID", requestId);

  // Um espaço ou uma quebra de linha colados junto com o valor no painel não fazem parte dele.
  const proof = secret?.trim();
  if (!proof) return headers;
  headers.set("X-Proxy-Secret", proof);
  const address = visitorAddress(received);
  if (address) headers.set("X-Client-IP", address);
  return headers;
}

/**
 * Os cabeçalhos da resposta ao navegador. O `fetch` já descompactou o corpo, então Content-Encoding
 * e Content-Length da API estariam errados aqui.
 *
 * O tipo só passa se for JSON. A página de erro da hospedagem é HTML com scripts, e quem abrisse o
 * endereço direto a veria rodar como se fosse deste site, ao alcance do id da sessão.
 */
export function responseHeaders(received: Headers): Headers {
  const headers = pick(received, FROM_API);
  const type = received.get("Content-Type") ?? "";
  headers.set("Content-Type", /^application\/json\b/i.test(type) ? type : "text/plain; charset=utf-8");
  // Toda resposta pode ter dado de um cliente: nem o navegador nem a CDN guardam.
  headers.set("Cache-Control", "no-store");
  return headers;
}
