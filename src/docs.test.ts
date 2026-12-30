// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { maxDuration } from "@/app/api/[...path]/route";
import { CLIENT_TIMEOUT_MS, UPSTREAM_TIMEOUT_MS } from "@/lib/proxy/timeouts";
import { SCENE_IDS } from "@/lib/scenarios";
import { MESSAGES } from "@/test/messages";
import pkg from "../package.json";

/**
 * O README aponta arquivos e testes como prova. Uma prova que não existe mais é pior do que nenhuma:
 * se algo citado mudar de nome ou de valor, isto falha e alguém relê a frase que se apoiava nele.
 */

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path: string) => readFileSync(root + path, "utf-8").replaceAll("\r\n", "\n");

const READMES = [
  { file: "README.md", locale: "en", prefix: "/en" },
  { file: "README.pt-BR.md", locale: "pt-BR", prefix: "/pt" },
] as const;

const SITE = "https://ia-agent-tech-for-humans-frontend.vercel.app";

interface Link {
  text: string;
  target: string;
  /** O nome do teste, que aparece ao passar o mouse. */
  title?: string;
}

const linksIn = (text: string): Link[] =>
  [...text.matchAll(/\[([^\]]*)\]\(([^)\s]+)(?: "([^"]+)")?\)/g)].map(([, label, target, title]) => ({
    text: label,
    target,
    title,
  }));

const proofs = (text: string) => linksIn(text).filter((link) => link.title);

describe.each(READMES)("$file", ({ file, locale, prefix }) => {
  const text = read(file);
  const links = linksIn(text);

  it("só aponta para arquivos que existem", () => {
    const local = links.map(({ target }) => target).filter((target) => !/^[a-z]+:/.test(target));
    expect(local.length).toBeGreaterThan(20);
    expect(local.filter((target) => !existsSync(root + target))).toEqual([]);
  });

  it("cada teste citado como prova existe no arquivo citado", () => {
    expect(proofs(text).length).toBeGreaterThan(8);
    const missing = proofs(text).filter(({ target, title }) => {
      const source = read(target);
      return !source.includes(`it("${title}"`) && !source.includes(`test("${title}"`);
    });
    expect(missing).toEqual([]);
  });

  it("tem os três roteiros, com o título que aparece na tela", () => {
    const scene = (id: (typeof SCENE_IDS)[number]) => ({
      text: MESSAGES[locale].entry.scene[id].title,
      target: `${SITE}${prefix}?scene=${id}`,
      title: undefined,
    });
    expect(links.filter(({ target }) => target.includes("?scene="))).toEqual(SCENE_IDS.map(scene));
  });

  it("os prazos, as versões e as larguras são os do código", () => {
    const seconds = [UPSTREAM_TIMEOUT_MS / 1000, maxDuration, CLIENT_TIMEOUT_MS / 1000];
    expect([...text.matchAll(/(\d+) s\b/g)].map(([, value]) => Number(value))).toEqual(seconds);

    const major = (name: keyof typeof pkg.dependencies) =>
      pkg.dependencies[name].match(/\d+/)![0];
    expect(text).toContain(`Next.js ${major("next")} (`);
    expect(text).toContain(`React ${major("react")},`);
    expect(text).toContain(`next-intl ${major("next-intl")} `);
    expect(text).toContain(`Tailwind CSS ${pkg.devDependencies.tailwindcss.match(/\d+/)![0]}.`);
    expect(text).toContain(`Node ${read(".nvmrc").trim()}:`);

    const [, widths, last] = text.match(/((?:\d+, )+\d+) (?:and|e) (\d+) px/)!;
    const tested = [...read("e2e/layout.spec.ts").matchAll(/\{ width: (\d+), height/g)];
    expect([...widths.split(", "), last]).toEqual(tested.slice(0, 4).map(([, width]) => width));
  });

  it("explica as mesmas variáveis que o .env.example", () => {
    const explained = [...text.matchAll(/^\| `([A-Z_]+)`/gm)].map(([, name]) => name);
    const example = [...read(".env.example").matchAll(/^(?:# )?([A-Z_]+)=/gm)].map(([, name]) => name);
    expect(explained).toEqual(example);
  });

  it("não usa travessão, como os textos do site", () => {
    expect(text).not.toMatch(/[\u2013\u2014]/);
  });
});

it("os dois READMEs dão as mesmas provas, na mesma ordem", () => {
  const [en, ptBR] = READMES.map(({ file }) =>
    proofs(read(file)).map(({ target, title }) => `${target} ${title}`)
  );
  expect(ptBR).toEqual(en);
});

it("toda imagem guardada aparece em um dos READMEs", () => {
  const both = READMES.map(({ file }) => read(file)).join();
  const unused = readdirSync(`${root}docs/screenshots`).filter((name) => !both.includes(name));
  expect(unused).toEqual([]);
});
