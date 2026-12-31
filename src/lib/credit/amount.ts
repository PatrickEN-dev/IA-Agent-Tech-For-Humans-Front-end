import type { Country } from "@/types/api";

/** O cifrão que cada país pode escrever. O da outra moeda não é tirado, e aí o valor é recusado. */
const SIGN: Record<Country, RegExp> = { BR: /R\$/g, US: /(?:US)?\$/g };

/**
 * Um valor digitado em um campo, na moeda da conta. `null` se não é um número, ou se veio na outra
 * moeda: nada aqui é convertido, então "R$ 5.000" em uma conta em dólares precisa ser perguntado.
 *
 * A forma decide o que é cada separador, e não o idioma da tela: três dígitos depois dele são
 * milhar, um ou dois são centavos. Assim "4.500", "4,500" e "4500,50" valem o que parecem valer.
 */
export function parseAmount(text: string, country: Country): number | null {
  const compact = text.replace(SIGN[country], "").replace(/\s/g, "").replace(/[.,]$/, "");
  const match = compact.match(/^(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,](\d{1,2}))?$/);
  if (!match) return null;
  return Number(`${match[1].replace(/[.,]/g, "")}.${match[2] ?? "0"}`);
}

export interface Scale {
  min: number;
  max: number;
  step: number;
}

/** Uma régua que cobre os valores dados, com fim e passo redondos. */
export function scaleFor(...values: number[]): Scale {
  const target = Math.max(1000, ...values) * 1.2;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const max = [1, 1.5, 2, 3, 5, 7.5, 10].map((n) => n * magnitude).find((n) => n >= target)!;
  const step = magnitude / 100 || 1;
  return { min: 0, max, step };
}
