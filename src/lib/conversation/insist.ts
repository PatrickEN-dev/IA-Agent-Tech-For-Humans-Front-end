import { describeFailure, wasRefused } from "./failure";

const ATTEMPTS = 3;
const RETRY_DELAY_MS = 1500;
/** Por quanto tempo insistir com um servidor que responde que ainda está iniciando. */
const WAKING_MS = 90_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Repete uma chamada que falhou, com pausas crescentes.
 *
 * Três tentativas bastam para um tropeço, mas não para o servidor gratuito acordando: um 503 volta
 * na hora, e a tela desistiria em cinco segundos de uma espera que leva mais de trinta.
 *
 * Um pedido recusado não se repete: a resposta seria a mesma, e quem passou do limite de uso
 * gastaria nisso as tentativas que lhe faltam.
 */
export async function insist<T>(call: () => Promise<T>, isOver: () => boolean): Promise<T> {
  const startedAt = Date.now();
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      const failure = describeFailure(error);
      const waking = failure.reason === "starting" && Date.now() - startedAt < WAKING_MS;
      if (isOver() || wasRefused(failure) || (attempt >= ATTEMPTS && !waking)) throw error;
      await sleep(RETRY_DELAY_MS * Math.min(attempt, ATTEMPTS));
      if (isOver()) throw error;
    }
  }
}
