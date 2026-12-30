import { parseEvals, parseGuardResult, parseMetrics, parseScenarios } from "@/lib/demo/wire";
import type { GuardLabRequest, GuardLabResult, GuardLabScenarios, Metrics } from "@/types/api";
import type { EvalReport } from "@/types/evals";
import { call, isGone, type CallContext } from "./api.service";

/** Fora do modo demo estes endereços não existem. Isso é `null`, e a tela esconde o bloco. */
async function getOrNull<T>(
  path: string,
  context: CallContext,
  parse: (body: unknown) => T
): Promise<T | null> {
  try {
    return parse(await call(path, context));
  } catch (error) {
    if (isGone(error)) return null;
    throw error;
  }
}

/** Os números e o laboratório da página /how-it-works. Nada aqui depende de sessão. */
export const demoApi = {
  getMetrics: (context: CallContext): Promise<Metrics | null> =>
    getOrNull("/demo/metrics", context, parseMetrics),

  getEvals: (context: CallContext): Promise<EvalReport | null> =>
    getOrNull("/demo/evals", context, parseEvals),

  getScenarios: (context: CallContext): Promise<GuardLabScenarios["scenarios"] | null> =>
    getOrNull("/demo/guard-lab", context, parseScenarios),

  async checkRewrite(
    rewrite: Omit<GuardLabRequest, "locale">,
    context: CallContext
  ): Promise<GuardLabResult> {
    const body = { ...rewrite, locale: context.locale };
    return parseGuardResult(await call("/demo/guard-lab", context, { method: "POST", body }));
  },
};
