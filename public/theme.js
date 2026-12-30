// Roda antes da primeira pintura, para a página não abrir clara e escurecer em seguida.
// É um arquivo, e não um script no HTML, para não depender de exceção na Content-Security-Policy.
// A mesma regra está em src/lib/theme.ts, que cuida do botão.
(function () {
  var dark = window.matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    var saved = null;
    try {
      saved = localStorage.getItem("theme");
    } catch {
      // Armazenamento bloqueado: segue o sistema.
    }
    var chosen = saved === "dark" || saved === "light" ? saved : null;
    document.documentElement.dataset.theme = chosen || (dark.matches ? "dark" : "light");
  }
  apply();
  dark.addEventListener("change", apply);
})();
