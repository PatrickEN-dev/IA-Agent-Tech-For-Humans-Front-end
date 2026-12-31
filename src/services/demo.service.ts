import { parseEvals, parseGuardResult, parseMetrics, parseScenarios } from "@/lib/demo/wire";
import type { Country, GuardLabRequest, GuardLabResult, GuardLabScenarios, Metrics } from "@/types/api";
import type { EvalReport } from "@/types/evals";
import { call, orNull, type CallContext } from "./api.service";

/**
 * Os números e o laboratório da página /how-it-works. Nada aqui depende de sessão.
 *
 * Fora do modo demo estes endereços não existem. Isso é `null`, e a tela esconde o bloco.
 */
export const demoApi = {
  getMetrics: (context: CallContext): Promise<Metrics | null> =>
    orNull(call("/demo/metrics", context).then(parseMetrics)),

  getEvals: (context: CallContext): Promise<EvalReport | null> =>
    orNull(call("/demo/evals", context).then(parseEvals)),

  /** As respostas de um país, com os valores dele. Um back-end antigo ignora o pedido e manda as brasileiras. */
  getScenarios: (
    context: CallContext & { country: Country }
  ): Promise<GuardLabScenarios["scenarios"] | null> =>
    orNull(call(`/demo/guard-lab?country=${context.country}`, context).then(parseScenarios)),

  async checkRewrite(
    rewrite: Omit<GuardLabRequest, "locale">,
    context: CallContext
  ): Promise<GuardLabResult> {
    const body = { ...rewrite, locale: context.locale };
    return parseGuardResult(await call("/demo/guard-lab", context, { method: "POST", body }));
  },
};
