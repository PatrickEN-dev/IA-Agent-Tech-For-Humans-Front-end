import { useEffect, useState } from "react";

/** `true` assim que o horário passa, mesmo com a tela parada. Uma data ilegível nunca vence. */
export function useExpired(expiresAt: string): boolean {
  const deadline = Date.parse(expiresAt);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const wait = deadline - Date.now();
    if (!(wait > 0)) return;
    const timer = setTimeout(() => setNow(Date.now()), wait + 1);
    return () => clearTimeout(timer);
  }, [deadline]);

  return now >= deadline;
}
