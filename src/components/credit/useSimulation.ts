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

/**
 * O resultado para os valores da tela, sempre calculado pelo servidor.
 *
 * Mexer em um controle cancela a pergunta anterior. O último resultado continua à vista até o novo
 * chegar: apagá-lo a cada passo do controle faria a tela piscar justo onde se quer comparar.
 */
export function useSimulation(sessionId: string, request: SimulationRequest) {
  const locale = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Simulation | null>(null);
  const [settled, setSettled] = useState<Settled | null>(null);

  // O pedido em texto: um objeto novo com os mesmos valores não é uma pergunta nova.
  const body = JSON.stringify(request);
  const key = `${attempt} ${locale} ${body}`;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const timer = setTimeout(async () => {
      let failure: Failure | null = null;
      try {
        const simulation = await creditApi.simulate(
          sessionId,
          JSON.parse(body) as SimulationRequest,
          { locale, signal }
        );
        if (!signal.aborted) setResult(simulation);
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

  const loading = settled?.key !== key;
  return {
    result,
    loading,
    failure: loading ? null : (settled?.failure ?? null),
    retry: () => setAttempt((count) => count + 1),
  };
}
