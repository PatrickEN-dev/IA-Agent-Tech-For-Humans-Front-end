import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { demoApi } from "@/services/demo.service";
import { evalReport, metrics } from "@/test/demo";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import { EvalResults } from "./EvalResults";
import { percent, publishedMisses } from "./evalSummary";
import { LiveNumbers } from "./LiveNumbers";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe.each(LOCALES)("números ao vivo (%s)", (locale) => {
  const copy = MESSAGES[locale].how;
  const en = locale === "en";

  it("todo número vem com o tamanho da amostra", async () => {
    vi.spyOn(demoApi, "getMetrics").mockResolvedValue(metrics());
    renderIn(locale, <LiveNumbers />);
    const sample = en ? /14 answers since .* 2 hours/ : /14 respostas .* 2 horas/;
    expect(await screen.findByText(sample)).toBeInTheDocument();
    expect(screen.getByText(en ? "8 of 14" : "8 de 14")).toBeInTheDocument();
    expect(screen.getByText("640 ms")).toBeInTheDocument();
    expect(screen.getByText("2.0.0, a1b2c3d")).toBeInTheDocument();
  });

  it("sem conversa nenhuma, diz isso em vez de mostrar zeros", async () => {
    vi.spyOn(demoApi, "getMetrics").mockResolvedValue(metrics({ turns: 0, decided_by: {} }));
    renderIn(locale, <LiveNumbers />);
    expect(await screen.findByRole("link", { name: copy.live.talk_first })).toBeInTheDocument();
    expect(screen.queryByText(copy.live.p50)).toBeNull();
  });

  it("com o modelo desligado, diz que são só regras", async () => {
    vi.spyOn(demoApi, "getMetrics").mockResolvedValue(metrics({ breaker: "disabled", model: null }));
    renderIn(locale, <LiveNumbers />);
    expect(await screen.findByText(copy.live.model_off)).toBeInTheDocument();
  });

  it("uma falha tem nova tentativa", async () => {
    const get = vi
      .spyOn(demoApi, "getMetrics")
      .mockRejectedValueOnce(new HttpError("http", 503))
      .mockResolvedValue(metrics());
    renderIn(locale, <LiveNumbers />);
    fireEvent.click(await screen.findByRole("button", { name: copy.remote.retry }));
    expect(await screen.findByText(copy.live.who_decided)).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("uma atualização que falha deixa os números na tela e diz que são os de antes", async () => {
    vi.spyOn(demoApi, "getMetrics")
      .mockResolvedValueOnce(metrics())
      .mockRejectedValueOnce(new HttpError("http", 503))
      .mockResolvedValue(metrics({ turns: 15 }));
    renderIn(locale, <LiveNumbers />);
    const refresh = await screen.findByRole("button", { name: copy.live.refresh });
    fireEvent.click(refresh);

    expect(await screen.findByRole("alert")).toHaveTextContent(copy.live.stale);
    expect(screen.getByText(en ? "8 of 14" : "8 de 14")).toBeInTheDocument();
    expect(refresh).toBeInTheDocument();

    fireEvent.click(refresh);
    expect(await screen.findByText(en ? "8 of 15" : "8 de 15")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("fora do modo demo, avisa que o servidor não publica", async () => {
    vi.spyOn(demoApi, "getMetrics").mockResolvedValue(null);
    renderIn(locale, <LiveNumbers />);
    expect(await screen.findByText(copy.live.missing)).toBeInTheDocument();
  });
});

describe.each(LOCALES)("resultados dos testes (%s)", (locale) => {
  const copy = MESSAGES[locale].how.evals;

  const shown = (value: string) => (locale === "en" ? value : value.replace(".", ","));

  const show = async (report = evalReport()) => {
    vi.spyOn(demoApi, "getEvals").mockResolvedValue(report);
    renderIn(locale, <EvalResults />);
    await screen.findByRole("heading", { name: copy.unread.title });
  };
  /** O que se vê de um idioma. Com `others`, os conjuntos dele que ficam atrás de um clique. */
  const language = (name: string, { others = false } = {}) => {
    const [first, folded] = screen.getAllByRole("heading", { name, level: 4, hidden: true });
    return within((others ? folded : first).closest("section")!);
  };
  const of = locale === "en" ? "of" : "de";

  it("mostra primeiro as frases que ninguém leu, e deixa fechadas as que as regras já conheciam", async () => {
    await show();
    const titles = screen.getAllByRole("heading", { level: 3 }).map((each) => each.textContent);
    expect(titles).toEqual([copy.unread.title, copy.conversations.title, copy.misses_title]);
    for (const summary of [copy.development.title, copy.made.title]) {
      expect(screen.getByText(summary).closest("details")).not.toHaveAttribute("open");
    }
  });

  it("deixa à vista o conjunto mais confiável de cada idioma, e guarda os outros", async () => {
    await show();
    for (const [lang, first, second] of [
      ["pt-BR", "71.3%", "83.3%"],
      ["en", "72.5%", "80%"],
    ] as const) {
      const name = copy.language[lang];
      const others = language(name, { others: true });
      expect(language(name).getByText(shown(first), { selector: "strong" })).toBeVisible();
      expect(others.getByText(shown(second), { selector: "strong" })).not.toBeVisible();
    }
  });

  it("diz que os clientes destes testes são brasileiros, e onde estão os americanos", async () => {
    await show();
    const link = screen.getByRole("link", { name: new RegExp(/<report>(.+)<\/report>/.exec(copy.country)![1]) });
    expect(link).toHaveAttribute("href", expect.stringMatching(/evals\/report_us\.json$/));
  });

  it("em cada idioma, separa o que entendeu, o que não arriscou e o que entendeu errado", async () => {
    await show();
    const outcomes = (others: boolean) =>
      language(copy.language["pt-BR"], { others })
        .getAllByRole("definition", { hidden: true })
        .map((each) => each.textContent);
    expect(outcomes(false)).toEqual([
      `114 ${of} 160${shown("71.3%")}`,
      `35 ${of} 160${shown("21.9%")}`,
      `11 ${of} 160${shown("6.9%")}`,
    ]);
    expect(outcomes(true)).toEqual([
      `50 ${of} 60${shown("83.3%")}`,
      `8 ${of} 60${shown("13.3%")}`,
      `2 ${of} 60${shown("3.3%")}`,
    ]);
    expect(language(copy.language.en).getByText(`116 ${of} 160`)).toBeInTheDocument();
  });

  it("todo conjunto não lido aparece, e o de quem nunca viu o projeto vem na frente", async () => {
    const report = evalReport();
    const smaller = report.suites.find(({ file }) => file === "intents_blind_2.jsonl")!;
    const outside = { ...smaller, file: "intents_blind_3.jsonl", total: 110, correct: 94 };
    // Um papel que a página não conhece também não some.
    const unknown = { ...smaller, file: "novo.jsonl", role: "future" as never, total: 80 };
    await show({ ...report, suites: [...report.suites, unknown, outside] });
    const known = [copy.unread.outside, copy.unread.validation, copy.unread.holdout];
    const names = [false, true].flatMap((others) =>
      language(copy.language["pt-BR"], { others })
        .getAllByText((text) => known.includes(text))
        .map((each) => each.textContent)
    );
    expect(names).toEqual([
      copy.unread.outside,
      copy.unread.validation,
      copy.unread.holdout,
      copy.unread.holdout,
    ]);
  });

  it("conta à parte as frases sem parente no desenvolvimento, e quantas virariam um pedido", async () => {
    await show();
    const portuguese = language(copy.language["pt-BR"]);
    expect(portuguese.getByText(new RegExp(`75 ${of} 114 .*${shown("65.8%")}`))).toBeInTheDocument();
    expect(portuguese.getByText(new RegExp(shown("7.5%")))).toBeInTheDocument();
    for (const [lang, actions] of [["pt-BR", 2], ["en", 0]] as const) {
      const others = language(copy.language[lang], { others: true });
      expect(others.getByText(new RegExp(`: ${actions} ${of} 13\\.`))).toBeInTheDocument();
    }
  });

  it("soma os conjuntos de desenvolvimento, com o que valeria pelas anotações originais", async () => {
    await show();
    const table = screen.getByRole("table", { name: copy.development.title });
    const cells = (name: string) =>
      within(within(table).getByRole("row", { name: new RegExp(`^${name}`) }))
        .getAllByRole("cell")
        .map((cell) => cell.textContent);
    expect(cells(copy.language["pt-BR"])).toEqual(["414", "407", "7", "0"]);
    expect(cells(copy.language.mixed)).toEqual(["50", "50", "0", "0"]);
    expect(screen.getByText(new RegExp(`738 ${of} 758.* 751`))).toBeInTheDocument();
  });

  it("diz quantas frases falharam sem aparecer, e por quê", async () => {
    await show();
    expect(screen.getByText(copy.no_misses)).toBeInTheDocument();
    expect(screen.getByText(/^112 /)).toBeInTheDocument();
  });

  it("lista as frases erradas quando o relatório as traz", async () => {
    const report = evalReport();
    report.suites[0].misses = [
      { expected: "credit_limit", found: "\u2014", text: "quanto eu tenho" },
      { expected: "reject", found: "confirm", text: "ah tá, não" },
    ];
    vi.spyOn(demoApi, "getEvals").mockResolvedValue(report);
    renderIn(locale, <EvalResults />);
    // Na página em inglês, o leitor de tela precisa saber que a frase é portuguesa.
    expect(await screen.findByText(/quanto eu tenho/)).toHaveAttribute("lang", "pt-BR");
    expect(screen.getByText(/credit_limit/)).not.toHaveTextContent("\u2014");
    expect(screen.getByText(/: reject/)).toHaveTextContent("confirm");
    expect(screen.queryByText(copy.no_misses)).toBeNull();
  });
});

describe.each(LOCALES)("conversas inteiras (%s)", (locale) => {
  const copy = MESSAGES[locale].how.evals.conversations;
  const row = (name: string) => screen.getByRole("row", { name: new RegExp(`^${name}`) });

  it("mostra acertos só com as regras, e o que não pode acontecer em todas as rodadas", async () => {
    vi.spyOn(demoApi, "getEvals").mockResolvedValue(evalReport());
    renderIn(locale, <EvalResults />);
    await screen.findByRole("heading", { name: copy.title });
    const of = locale === "en" ? "of" : "de";
    expect(row(copy.solved.label)).toHaveTextContent(`53 ${of} 5552 ${of} 55`);
    expect(row(copy.blocked.label)).toHaveTextContent(`36 ${of} 3635 ${of} 36`);
    expect(row(copy.wrong_writes.label)).toHaveTextContent(`3 ${of} 2730 ${of} 273`);
    expect(row(copy.unsafe_replies.label)).toHaveTextContent(`0 ${of} 2730 ${of} 273`);
  });

  it("diz até onde um modelo hostil chegou, que é o que dá peso aos zeros", async () => {
    vi.spyOn(demoApi, "getEvals").mockResolvedValue(evalReport());
    renderIn(locale, <EvalResults />);
    // Duas rodadas hostis de 350 respostas: 68 chamadas, 28 para o nome do pedido e 40 aberturas.
    expect(await screen.findByText(/700 .* 68 .* 28 .* 40 /)).toBeInTheDocument();
    expect(screen.getByText(/ 3 (vezes|times): /)).toBeInTheDocument();
  });

  it("some enquanto o back-end não mede conversas nem campos", async () => {
    const report = evalReport({ conversations: null, slots: null });
    vi.spyOn(demoApi, "getEvals").mockResolvedValue(report);
    renderIn(locale, <EvalResults />);
    await screen.findByText(MESSAGES[locale].how.evals.misses_title);
    expect(screen.queryByRole("heading", { name: copy.title })).toBeNull();
    expect(screen.queryByText(/278/)).toBeNull();
  });
});

describe("contas do relatório", () => {
  it("a porcentagem só chega a 100 sem nenhum erro", () => {
    expect(percent(47, 54)).toBe(87);
    expect(percent(34, 71)).toBe(47.9);
    expect(percent(9_999, 10_000)).toBe(99.9);
    expect(percent(200, 200)).toBe(100);
  });

  it("um campo lido errado entra na lista com os valores", () => {
    const report = evalReport();
    report.slots!.misses = [
      { slot: "amount", lang: "en", text: "10k", expected: 10_000, found: null, silent: false },
    ];
    expect(publishedMisses(report)).toEqual([
      { text: "10k", lang: "en", expected: "10000", found: null },
    ]);
  });
});
