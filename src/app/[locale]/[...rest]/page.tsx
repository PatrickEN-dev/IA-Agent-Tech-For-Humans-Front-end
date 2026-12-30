import { notFound } from "next/navigation";

/**
 * Sem esta rota, um endereço desconhecido não casa com nada dentro de `[locale]` e o Next
 * mostra a página 404 padrão dele, em inglês, para todo mundo.
 */
export default function UnknownPage() {
  notFound();
}
