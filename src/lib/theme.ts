export type Theme = "light" | "dark";

const STORAGE_KEY = "theme";

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function savedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "dark" || saved === "light" ? saved : null;
  } catch {
    return null;
  }
}

/** Põe na página o tema em vigor: o que o cliente escolheu ou, sem escolha, o do sistema. */
export function applyTheme(): void {
  document.documentElement.dataset.theme = savedTheme() ?? systemTheme();
}

/**
 * Troca o tema. Voltar ao que o sistema já usa apaga a escolha em vez de fixá-la: assim a página
 * volta a escurecer e clarear junto com o aparelho.
 */
export function toggleTheme(): void {
  const next: Theme = (savedTheme() ?? systemTheme()) === "dark" ? "light" : "dark";
  try {
    if (next === systemTheme()) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Sem armazenamento a troca vale só para esta página.
  }
  document.documentElement.dataset.theme = next;
}
