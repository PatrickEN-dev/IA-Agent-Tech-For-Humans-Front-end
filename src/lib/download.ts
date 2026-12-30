/** Entrega um objeto ao visitante como arquivo, sem passar por servidor nenhum. */
export function saveJson(data: unknown, fileName: string): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
  );
  Object.assign(document.createElement("a"), { href: url, download: fileName }).click();
  // O Safari lê o endereço depois do clique: soltá-lo na hora cancelaria o download.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
