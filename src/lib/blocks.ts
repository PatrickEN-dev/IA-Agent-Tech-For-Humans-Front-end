/**
 * Texto do back-end em blocos: parágrafos, listas ("- item") e linhas de dados ("Rótulo: valor").
 *
 * É formatação, como em um markdown mínimo, e nunca lógica: se uma linha não for reconhecida ela
 * aparece como texto, e nenhuma decisão da interface depende disso. As regras olham a forma da
 * linha, e não as palavras, para valerem nos dois idiomas.
 */

export interface DataRow {
  label: string;
  value: string;
}

export type Block =
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "kv"; rows: DataRow[] };

// Rótulo: letras, espaço, hífen, apóstrofo e parênteses ("Score-based ceiling", "Your score's
// ceiling"). Sem ponto nem vírgula, que são sinais de frase.
const DATA_LINE = /^(\p{L}[\p{L}\p{N} '’()/-]{1,39}):\s+(\S.{0,59})$/u;
const MAX_LABEL_WORDS = 6;

/** Frase, e não valor: termina em pontuação que não seja a de uma abreviação ("11:27 a.m."). */
const ENDS_LIKE_A_SENTENCE = /[?!]$|(?:\p{L}{2}|[^\p{L}])\.$/u;

/** Começa como um número ou um valor em dinheiro. */
const STARTS_WITH_NUMBER = /^[+-]?(?:R\$|US\$|[$€£])?\s*\d/u;

function asDataRow(line: string): DataRow | null {
  const match = line.match(DATA_LINE);
  if (!match) return null;
  const [, label, value] = match;
  if (label.trim().split(/\s+/).length > MAX_LABEL_WORDS) return null;
  return ENDS_LIKE_A_SENTENCE.test(value) ? null : { label: label.trim(), value: value.trim() };
}

export function parseBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  const lines = content.split("\n").map((line) => line.trim());
  const rows = lines.map(asDataRow);
  let previousWasBlank = true;

  lines.forEach((line, index) => {
    const last = previousWasBlank ? undefined : blocks.at(-1);
    previousWasBlank = line === "";
    if (!line) return;

    const row = rows[index];
    // Uma linha sozinha só vira tabela se o valor for um número. "Dica: fale com a gente" é
    // texto; já "Dívidas: não" no meio de um resumo é um dado, e as vizinhas mostram isso.
    if (row && (rows[index - 1] || rows[index + 1] || STARTS_WITH_NUMBER.test(row.value))) {
      if (last?.type === "kv") last.rows.push(row);
      else blocks.push({ type: "kv", rows: [row] });
      return;
    }

    const item = line.match(/^[-•]\s+(.+)$/)?.[1];
    if (item) {
      if (last?.type === "ul") last.items.push(item);
      else blocks.push({ type: "ul", items: [item] });
      return;
    }

    if (last?.type === "p") last.text += `\n${line}`;
    else blocks.push({ type: "p", text: line });
  });

  return blocks;
}

// Só dois asteriscos de cada lado. O CPF mascarado ("450.***.***-78") tem três, e virava negrito.
const BOLD = /(?<!\*)\*\*([^*]+)\*\*(?!\*)/g;

/** Os trechos de um texto, na ordem, com o que está em negrito marcado. */
export function splitBold(text: string): { text: string; bold: boolean }[] {
  return text
    .split(BOLD)
    .map((part, index) => ({ text: part, bold: index % 2 === 1 }))
    .filter((part) => part.text !== "");
}

/** O texto como deve ser lido em voz alta, sem as marcas de negrito. */
export function plainText(content: string): string {
  return content.replace(BOLD, "$1");
}
