import { cleanup, fireEvent, screen } from "@testing-library/react";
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
    expect(await screen.findByText(en ? /14 answers since .* 2 hours/ : /14 respostas .* 2 horas/));
    expect(screen.getByText(en ? "8 of 14" : "8 de 14")).toBeInTheDocument();
    expect(screen.getByText("640 ms")).toBeInTheDocument();
    expect(screen.getByText("2.0.0 · a1b2c3d")).toBeInTheDocument();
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

  it("fora do modo demo, avisa que o servidor não publica", async () => {
    vi.spyOn(demoApi, "getMetrics").mockResolvedValue(null);
    renderIn(locale, <LiveNumbers />);
    expect(await screen.findByText(copy.live.missing)).toBeInTheDocument();
  });
});

describe.each(LOCALES)("resultados dos testes (%s)", (locale) => {
  const copy = MESSAGES[locale].how.evals;

  const shown = (value: string) => (locale === "en" ? value : value.replace(".", ","));

  it("põe os dois conjuntos lado a lado e diz em qual confiar", async () => {
    vi.spyOn(demoApi, "getEvals").mockResolvedValue(evalReport());
    renderIn(locale, <EvalResults />);
    expect(await screen.findAllByText(copy.holdout.label)).toHaveLength(2);
    expect(screen.getAllByText("100%")).toHaveLength(3);
    for (const holdout of ["87%", "40.9%", "47.9%"]) {
      expect(screen.getByText(shown(holdout))).toBeInTheDocument();
    }
    expect(screen.getByText(copy.no_suite)).toBeInTheDocument();
  });

  it("sem frases publicadas, diz quantas ficaram de fora e por quê", async () => {
    vi.spyOn(demoApi, "getEvals").mockResolvedValue(evalReport());
    renderIn(locale, <EvalResults />);
    expect(await screen.findByText(copy.no_misses)).toBeInTheDocument();
    expect(screen.getByText(/^57 /)).toBeInTheDocument();
  });

  it("lista as frases erradas quando o relatório as traz", async () => {
    const report = evalReport();
    report.suites[0].misses = [
      { expected: "credit_limit", found: "\u2014", text: "quanto eu tenho" },
      { expected: "reject", found: "confirm", text: "ah tá, não" },
    ];
    vi.spyOn(demoApi, "getEvals").mockResolvedValue(report);
    renderIn(locale, <EvalResults />);
    expect(await screen.findByText(/quanto eu tenho/)).toBeInTheDocument();
    expect(screen.getByText(/credit_limit/)).not.toHaveTextContent("\u2014");
    expect(screen.getByText(/reject/)).toHaveTextContent("confirm");
    expect(screen.queryByText(copy.no_misses)).toBeNull();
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
    report.slots.misses = [
      { slot: "amount", lang: "en", text: "10k", expected: 10_000, found: null, silent: false },
    ];
    expect(publishedMisses(report)).toEqual([{ text: "10k", expected: "10000", found: null }]);
  });
});
