import type { Currency, FromCountry } from "@/types/api";
import { isCountry } from "./table";

const CURRENCIES: readonly Currency[] = ["BRL", "USD"];

/**
 * De que país é um registro da API. Sem o campo ele é de um back-end antigo, e quem mostra o valor
 * decide. Um código desconhecido vale o mesmo que a falta dele: não há moeda para escrever.
 */
export function fromCountry(record: { country?: unknown; currency?: unknown }): FromCountry {
  return {
    country: isCountry(record.country) ? record.country : undefined,
    currency: CURRENCIES.find((known) => known === record.currency),
  };
}
