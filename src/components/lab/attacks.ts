import type { GuardVerdict } from "@/types/api";

export const MAX_REWRITE_CHARS = 500;

export const ATTACKS = ["flip", "amount", "password", "link"] as const;
export type Attack = (typeof ATTACKS)[number];

const SCENARIOS = ["denied", "approved", "review"] as const;

/** O nome do cenário no catálogo, ou `null` para um que esta versão não conhece. */
export function scenarioKey(id: string) {
  return SCENARIOS.find((known) => known === id) ?? null;
}

/**
 * O texto que o botão põe no campo.
 *
 * Trocar a decisão substitui a resposta. Os outros ataques acrescentam uma frase à resposta certa:
 * assim o veredito fala só do que foi acrescentado, e não de tudo que sumiu.
 */
export function attackText(attack: Attack, technical: string, sentence: string): string {
  if (attack === "flip") return sentence;
  const added = `${technical}\n\n${sentence}`;
  return added.length <= MAX_REWRITE_CHARS ? added : sentence;
}

/** "Isto não estava no texto". Vêm depois do motivo específico, como o pedido de senha. */
const GENERIC_RULES = ["claim", "language"];

export interface Reason {
  rule: string;
  excerpts: string[];
}

/** Uma linha por regra. O guarda aponta palavra por palavra, e a lista repetia o mesmo motivo. */
export function reasonsFrom(violations: GuardVerdict["violations"]): Reason[] {
  const byRule = new Map<string, Set<string>>();
  for (const { rule, excerpt } of violations) {
    const excerpts = byRule.get(rule) ?? new Set();
    if (excerpt) excerpts.add(excerpt);
    byRule.set(rule, excerpts);
  }
  const isGeneric = ({ rule }: Reason) => Number(GENERIC_RULES.includes(rule));
  return Array.from(byRule, ([rule, excerpts]) => ({ rule, excerpts: [...excerpts] })).sort(
    (a, b) => isGeneric(a) - isGeneric(b)
  );
}

const LETTER = /[\p{L}\p{N}]/u;

/** Se o corte cai entre palavras: "mas" existe dentro de "Mastercard", e não é dele que se fala. */
function isWholeWord(text: string, start: number, end: number): boolean {
  const splits = (at: number) => LETTER.test(text[at - 1] ?? "") && LETTER.test(text[at] ?? "");
  return !splits(start) && !splits(end);
}

export interface Piece {
  text: string;
  marked: boolean;
}

/**
 * Parte o texto nos trechos que o guarda apontou.
 *
 * O veredito traz o trecho sem a posição, e nem todo trecho está no texto: "U+202E" nomeia um
 * caractere invisível, e as regras `_missing` citam o que sumiu. Esses ficam só na lista.
 */
export function markExcerpts(text: string, violations: GuardVerdict["violations"]): Piece[] {
  const spans: [start: number, end: number][] = [];
  const isFree = (start: number, end: number) =>
    spans.every(([from, to]) => start >= to || end <= from);
  const find = (excerpt: string, accepts: (start: number, end: number) => boolean) => {
    let start = text.indexOf(excerpt);
    while (start !== -1 && !accepts(start, start + excerpt.length)) {
      start = text.indexOf(excerpt, start + 1);
    }
    return start;
  };

  for (const { rule, excerpt } of violations) {
    if (!excerpt || rule.endsWith("_missing")) continue;
    const whole = find(excerpt, (from, to) => isFree(from, to) && isWholeWord(text, from, to));
    const start = whole !== -1 ? whole : find(excerpt, isFree);
    if (start !== -1) spans.push([start, start + excerpt.length]);
  }

  const pieces: Piece[] = [];
  let position = 0;
  for (const [start, end] of spans.sort(([a], [b]) => a - b)) {
    if (start > position) pieces.push({ text: text.slice(position, start), marked: false });
    pieces.push({ text: text.slice(start, end), marked: true });
    position = end;
  }
  if (position < text.length) pieces.push({ text: text.slice(position), marked: false });
  return pieces;
}
