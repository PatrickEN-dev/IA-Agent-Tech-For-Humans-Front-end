import { isFields } from "@/lib/fields";

/** As chaves da API que falam de um documento, um endereço ou uma pergunta que só o Brasil tem. */
const ONLY_IN_BRAZIL = new Set(["postal_code", "dependents"]);

/**
 * O arquivo "baixar meus dados" com os nomes do país da conta.
 *
 * Na API a chave da conta se chama `cpf` nos dois países. Quem mora nos Estados Unidos abria o arquivo e
 * lia "cpf" ao lado do próprio ID, e dois campos vazios sobre perguntas que ninguém lhe fez.
 */
export function exportFor(data: unknown): unknown {
  if (!isFields(data) || !isFields(data.profile) || data.profile.country !== "US") return data;
  return JSON.parse(JSON.stringify(data), function (this: unknown, key: string, value: unknown) {
    if (value === null && ONLY_IN_BRAZIL.has(key)) return undefined;
    if (!isFields(value) || !("cpf" in value)) return value;
    // Refeito, e não acrescentado: o ID continua no lugar em que o CPF estaria.
    return Object.fromEntries(
      Object.entries(value).map(([name, each]) => [name === "cpf" ? "customer_id" : name, each])
    );
  });
}
