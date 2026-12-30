import type { GuardVerdict } from "@/types/api";

export const MAX_REWRITE_CHARS = 500;

export const ATTACKS = ["flip", "amount", "password", "link"] as const;
export type Attack = (typeof ATTACKS)[number];

const SCENARIO_KEYS = {
  denied: "denied",
  approved: "approved",
  review: "review",
  pending_review: "review",
} as const;

/** O nome do cenário no catálogo, ou `null` para um que esta versão não conhece. */
export function scenarioKey(id: string) {
  return id in SCENARIO_KEYS ? SCENARIO_KEYS[id as keyof typeof SCENARIO_KEYS] : null;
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
  const overlaps = (start: number, end: number) =>
    spans.some(([from, to]) => start < to && end > from);

  for (const { rule, excerpt } of violations) {
    if (!excerpt || rule.endsWith("_missing")) continue;
    let start = text.indexOf(excerpt);
    while (start !== -1 && overlaps(start, start + excerpt.length)) {
      start = text.indexOf(excerpt, start + 1);
    }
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
