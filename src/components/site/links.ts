const AUTHOR = "https://github.com/PatrickEN-dev";
const BACK_END = `${AUTHOR}/IA-Agent-Tech-For-Humans-Back-end`;

export const GITHUB = {
  author: AUTHOR,
  front: `${AUTHOR}/IA-Agent-Tech-For-Humans-Front-end`,
  back: BACK_END,
} as const;

const file = (path: string) => `${BACK_END}/blob/main/${path}`;

/** Onde cada afirmação da página "Como funciona" pode ser conferida no código. */
export const CODE = {
  rules: file("src/nlu/rules.py"),
  guard: file("src/llm/guard.py"),
  policy: file("src/policy/credit_policy.py"),
  review: file("src/services/review_service.py"),
  evals: file("scripts/eval_intents.py"),
  live: file("src/observability/metrics.py"),
} as const;

/** Formulário de issue já preenchido. O texto do visitante não vai na URL: ele cola se quiser. */
export function bypassIssueUrl(title: string, body: string): string {
  return `${BACK_END}/issues/new?${new URLSearchParams({ title, body })}`;
}

/**
 * Um link no meio de um texto. O sublinhado é mais claro que a palavra: cheio, uma frase com cinco
 * links virava um bloco de riscos.
 */
export const TEXT_LINK =
  "rounded-sm font-medium text-navy-ink underline decoration-navy-ink/40 underline-offset-4 hover:decoration-navy-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink";
