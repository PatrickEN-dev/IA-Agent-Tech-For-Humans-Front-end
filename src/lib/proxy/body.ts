/** O maior corpo que a API aceita. Barrar aqui poupa a viagem, e acordar o servidor à toa. */
export const MAX_BODY_BYTES = 65_536;

export class BodyTooLargeError extends Error {}

/**
 * O corpo do pedido, ou `undefined` se não houver.
 *
 * O tamanho declarado só serve para recusar cedo. Um envio em pedaços não declara nenhum, então a
 * conta é refeita durante a leitura, que para assim que passa do limite.
 */
export async function readBody(request: Request): Promise<Uint8Array<ArrayBuffer> | undefined> {
  if (Number(request.headers.get("Content-Length")) > MAX_BODY_BYTES) throw new BodyTooLargeError();
  if (!request.body) return undefined;

  const chunks: Uint8Array[] = [];
  let size = 0;
  // Sair do laço com um erro também cancela o resto do envio.
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) throw new BodyTooLargeError();
    chunks.push(chunk);
  }
  if (size === 0) return undefined;

  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}
