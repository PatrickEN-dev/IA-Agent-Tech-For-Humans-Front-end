import type { MouseEvent } from "react";

const SAME_PRESS_MS = 400;
let lastKey = -SAME_PRESS_MS;

/**
 * Ignora, em um botão ou link, o segundo clique de um clique duplo.
 *
 * A API responde em menos tempo do que separa os dois. O segundo caía no que tinha acabado de
 * aparecer no lugar do primeiro: entrar como um cliente já mandava uma mensagem que ninguém
 * escolheu, e um "não" respondia também à pergunta seguinte da entrevista.
 *
 * `detail` conta os cliques no mesmo ponto. No teclado e no leitor de tela ele é zero, e o que diz se é o mesmo gesto,
 * ou a tecla segurada, é o tempo entre um e outro. O Enter dado em um campo não conta: quem insiste nele durante a
 * espera quer enviar a mensagem, e ela ficava parada sem explicação.
 */
export function ignoreSecondClick(event: MouseEvent): void {
  if (!(event.target as Element).closest("button, a")) return;
  const isKey = event.detail === 0;
  const isAgain = isKey ? event.timeStamp - lastKey < SAME_PRESS_MS : event.detail > 1;
  if (isKey && !(document.activeElement instanceof HTMLInputElement)) lastKey = event.timeStamp;
  if (!isAgain) return;
  event.preventDefault();
  event.stopPropagation();
}
