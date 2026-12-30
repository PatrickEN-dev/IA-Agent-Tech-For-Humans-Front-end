import { useEffect, useState } from "react";

/**
 * O prazo de uma proposta: `running`, `passed` assim que o horário passa, mesmo com a tela parada,
 * ou `unknown`.
 *
 * Só vence aqui o que apareceu dentro do prazo. Uma proposta que já chega vencida diz mais sobre o
 * relógio do aparelho do que sobre ela: quem a mantém aberta é o servidor, e é ele que recusa.
 */
export function useDeadline(expiresAt: string): "running" | "passed" | "unknown" {
  const deadline = Date.parse(expiresAt);
  const [now, setNow] = useState(() => Date.now());
  const [known] = useState(now < deadline);

  useEffect(() => {
    const wait = deadline - Date.now();
    if (!(wait > 0)) return;
    const timer = setTimeout(() => setNow(Date.now()), wait + 1);
    return () => clearTimeout(timer);
  }, [deadline]);

  if (!known || Number.isNaN(deadline)) return "unknown";
  return now >= deadline ? "passed" : "running";
}
