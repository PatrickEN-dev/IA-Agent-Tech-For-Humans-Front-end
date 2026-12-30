import type { Messages } from "next-intl";
import type { TurnTrace } from "@/types/api";

type TraceCopy = Messages["trace"];

const KNOWN_DECIDERS = ["rule", "model", "cache", "state", "button", "persona"] as const;

/** Quem decidiu, ou `other` se o back-end criou uma origem que esta versão não conhece. */
export function deciderKey(decidedBy: string): keyof TraceCopy["decided_by"] {
  return KNOWN_DECIDERS.find((known) => known === decidedBy) ?? "other";
}

/**
 * Quem escreveu a resposta.
 *
 * O texto do modelo só chega ao cliente se o guarda deixou passar, então é o passo do guarda que
 * responde. Sem ele, a resposta inteira saiu do código, mesmo que o modelo tenha sido chamado.
 */
export function authorKey(trace: TurnTrace): keyof TraceCopy["author"] {
  const guard = trace.steps.findLast((step) => step.kind === "guard");
  if (guard?.status === "ok") return "model_opening";
  if (guard?.status === "rejected") return "opening_dropped";
  return trace.policy_version ? "policy" : "code";
}
