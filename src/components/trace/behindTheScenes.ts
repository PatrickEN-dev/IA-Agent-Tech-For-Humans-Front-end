import { useSyncExternalStore } from "react";

const STORAGE_KEY = "behind_the_scenes";

const listeners = new Set<() => void>();
/** A escolha desta aba, para quando o navegador não deixa guardar nada. */
let chosen: boolean | null = null;

function isShown(): boolean {
  if (chosen !== null) return chosen;
  try {
    return localStorage.getItem(STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setBehindTheScenes(shown: boolean): void {
  chosen = shown;
  try {
    // Só a escolha que foge do padrão é guardada.
    if (shown) localStorage.setItem(STORAGE_KEY, "on");
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Vale até a aba fechar.
  }
  listeners.forEach((listener) => listener());
}

/** Se a linha de bastidores aparece abaixo das respostas. Desligada até alguém pedir para ver. */
export function useBehindTheScenes(): boolean {
  return useSyncExternalStore(subscribe, isShown, () => false);
}
