/**
 * Confere este repositório contra o do back-end, sem subir nenhum dos dois.
 *
 *   npm run contract:check                 # o main do GitHub
 *   npm run contract:check -- ../back-end  # uma cópia local
 *
 * Os dois são publicados em separado. O que cada um promete ao outro está em arquivos versionados:
 * o documento OpenAPI, os roteiros da tela inicial e o código para onde a página "Como funciona"
 * aponta. Uma diferença aqui aparece no CI, e não na tela de quem visita.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CODE, GITHUB } from "../src/components/site/links.ts";
import { CODES, FIELDS } from "../src/test/realAnswers.ts";
import { summarize } from "./openapi.mjs";

const copy = process.argv[2];

/** O texto de um arquivo do back-end, ou `null` se ele não existe lá. */
async function read(path) {
  if (copy) {
    const file = join(copy, path);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  }
  const url = `${GITHUB.back.replace("//github.com/", "//raw.githubusercontent.com/")}/main/${path}`;
  const response = await fetch(url);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

const document = await read("docs/openapi.json");
if (document === null) {
  // Na primeira publicação o front pode chegar antes. Não há com o que comparar, e nada quebrou.
  console.log("::warning::The back end has no docs/openapi.json yet: nothing to compare with.");
  process.exit(0);
}

const problems = [];
const compare = (what, ours, theirs) => {
  for (const name of new Set([...Object.keys(ours), ...Object.keys(theirs)])) {
    const [here, there] = [ours[name], theirs[name]].map((values) => JSON.stringify(values));
    if (here !== there) problems.push(`${what} ${name}\n    here:  ${here}\n    there: ${there}`);
  }
};
const { codes, fields } = summarize(JSON.parse(document));
compare("codes of", CODES, codes);
compare("fields of", FIELDS, fields);
if (problems.length > 0) problems.push("record the answers again: npm run contract:record");

const scenarios = await read("docs/scenarios.json");
const ours = readFileSync(new URL("../docs/scenarios.json", import.meta.url), "utf8");
if (scenarios?.replaceAll("\r", "") !== ours.replaceAll("\r", "")) {
  problems.push("docs/scenarios.json is not the same in both repositories: copy this one there");
}

for (const link of Object.values(CODE)) {
  const path = link.split("/blob/main/")[1];
  if ((await read(path)) === null) problems.push(`the page links to ${path}, which is not there`);
}

if (problems.length > 0) {
  console.error(`The back end and this repository disagree:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("The back end and this repository agree.");
