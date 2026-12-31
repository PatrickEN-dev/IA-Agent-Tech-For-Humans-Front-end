import "@testing-library/jest-dom/vitest";

// O jsdom conhece o <dialog>, mas não abre nem fecha. Aqui ele faz o mínimo: foco preso, Esc e fundo
// inerte são testados no navegador (e2e). Os testes do servidor rodam sem DOM nenhum.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  // Também não tem rolagem, e por isso nem a função que a pede.
  // O Chrome novo devolve uma promessa. Um efeito que a repassa ao React derruba a tela quando ela é
  // chamada como limpeza, então o teste precisa devolver o mesmo.
  Element.prototype.scrollIntoView = () => Promise.resolve();
}
