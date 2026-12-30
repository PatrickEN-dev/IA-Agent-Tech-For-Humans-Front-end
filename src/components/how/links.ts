const BACK_END = "https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end";
const FRONT_END = "https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end";

const file = (path: string) => `${BACK_END}/blob/main/${path}`;

/** Onde cada afirmação da página pode ser conferida no código. */
export const CODE = {
  rules: file("src/nlu/rules.py"),
  guard: file("src/llm/guard.py"),
  policy: file("src/policy/credit_policy.py"),
  review: file("src/services/review_service.py"),
  evals: file("scripts/eval_intents.py"),
  report: file("evals/report.json"),
  live: file("src/observability/metrics.py"),
  back_end: BACK_END,
  front_end: FRONT_END,
} as const;

/** Formulário de issue já preenchido. O texto do visitante não vai na URL: ele cola se quiser. */
export function bypassIssueUrl(title: string, body: string): string {
  return `${BACK_END}/issues/new?${new URLSearchParams({ title, body })}`;
}
