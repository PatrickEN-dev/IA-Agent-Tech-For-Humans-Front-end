import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { describeFailure, type Failure } from "@/lib/conversation/failure";
import { creditApi } from "@/services/credit.service";
import type { Simulation, SimulationRequest } from "@/types/api";

/** Tempo sem mexer nos controles antes de perguntar ao servidor. */
const SETTLE_MS = 250;

interface Settled {
  key: string;
  failure: Failure | null;
}

interface Answer {
  /** A pergunta deste resultado, que pode já não ser a da tela. */
  request: SimulationRequest;
  result: Simulation;
}

/**
 * O resultado para os valores da tela, sempre calculado pelo servidor. Sem pedido, ninguém é perguntado.
 *
 * Mexer em um controle cancela a pergunta anterior. O último resultado continua à vista até o novo
 * chegar: apagá-lo a cada passo do controle faria a tela piscar justo onde se quer comparar.
 */
export function useSimulation(sessionId: string, request: SimulationRequest | null) {
  const locale = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [settled, setSettled] = useState<Settled | null>(null);

  // O pedido em texto: um objeto novo com os mesmos valores não é uma pergunta nova.
  const body = request && JSON.stringify(request);
  const key = `${attempt} ${locale} ${body}`;

  useEffect(() => {
    if (body === null) return;
    const controller = new AbortController();
    const { signal } = controller;

    const timer = setTimeout(async () => {
      let failure: Failure | null = null;
      try {
        const asked = JSON.parse(body) as SimulationRequest;
        const result = await creditApi.simulate(sessionId, asked, { locale, signal });
        if (!signal.aborted) setAnswer({ request: asked, result });
      } catch (error) {
        failure = describeFailure(error);
      }
      if (!signal.aborted) setSettled({ key, failure });
    }, SETTLE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [sessionId, locale, body, key]);

  const loading = body !== null && settled?.key !== key;
  return {
    answer,
    loading,
    failure: loading ? null : (settled?.failure ?? null),
    retry: () => setAttempt((count) => count + 1),
  };
}
