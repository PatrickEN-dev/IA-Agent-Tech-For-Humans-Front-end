/**
 * O que importa ao front no documento OpenAPI da API: os campos de cada esquema, e os valores dos
 * que só aceitam uma lista de códigos. Frases, exemplos e a ordem não entram.
 */
export function summarize({ components: { schemas } }) {
  const listed = (schema) => {
    if (!schema) return [];
    const target = schema.$ref ? schemas[schema.$ref.split("/").at(-1)] : schema;
    if (target.properties) return [];
    if (target.enum) return target.enum;
    if (target.const) return [target.const];
    return [...(target.anyOf ?? []), target.items, target.propertyNames].flatMap(listed);
  };
  const codes = {};
  const fields = {};
  for (const [name, { properties }] of Object.entries(schemas)) {
    if (!properties) continue;
    fields[name] = Object.keys(properties).sort();
    for (const [field, schema] of Object.entries(properties)) {
      const values = listed(schema);
      if (values.length > 0) codes[`${name}.${field}`] = values;
    }
  }
  return { codes, fields };
}
