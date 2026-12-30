import type { MouseEvent } from "react";

/**
 * Ignora, em um botão ou link, o segundo clique de um clique duplo.
 *
 * A API responde em menos tempo do que separa os dois. O segundo caía no que tinha acabado de
 * aparecer no lugar do primeiro: entrar como um cliente já mandava uma mensagem que ninguém
 * escolheu, e um "não" respondia também à pergunta seguinte da entrevista.
 *
 * `detail` conta os cliques no mesmo ponto. No teclado e no leitor de tela ele é zero.
 */
export function ignoreSecondClick(event: MouseEvent): void {
  if (event.detail <= 1 || !(event.target as Element).closest("button, a")) return;
  event.preventDefault();
  event.stopPropagation();
}
