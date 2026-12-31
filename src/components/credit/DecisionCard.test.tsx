import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decision } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { Decision, DecisionOutcome } from "@/types/api";
import { DecisionCard } from "./DecisionCard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const text = () => screen.getByRole("article").textContent!.replaceAll("\u00a0", " ");

describe.each(LOCALES)("comprovante da decisão (%s)", (locale) => {
  const copy = MESSAGES[locale].credit;
  const amount = locale === "en" ? "R$ 15,000.00" : "R$ 15.000,00";

  it("diz o resultado, o protocolo, os valores da régua e a regra usada", () => {
    renderIn(locale, <DecisionCard decision={decision()} readOnly />);
    const card = screen.getByRole("article", {
      name: `${copy.kind.limit_increase} ${copy.outcome.denied}`,
    });
    expect(card).toHaveTextContent("BA-2026-7F3K9Q");
    expect(text()).toContain(copy.bar.requested + amount);
    expect(card).toHaveTextContent(/2027\.1.*R4-ABOVE-CEILING/);
  });

  it("separa em palavras o que dá para fazer hoje do que não dá", () => {
    renderIn(locale, <DecisionCard decision={decision()} readOnly />);
    const listAfter = (label: string) =>
      within(screen.getByText(label).parentElement!).getByRole("list");
    expect(listAfter(copy.counterfactual.reachable)).toHaveTextContent("seria aprovado na hora");
    expect(listAfter(copy.counterfactual.unreachable)).toHaveTextContent("score de 700");
  });

  it.each(Object.keys(copy.outcome) as DecisionOutcome[])("tem um nome para %s", (outcome) => {
    renderIn(locale, <DecisionCard decision={decision({ outcome })} readOnly />);
    expect(screen.getByText(copy.outcome[outcome])).toBeInTheDocument();
  });
});

it.each(LOCALES)("um pedido que o cliente cancelou não aparece como recusado (%s)", (locale) => {
  const copy = MESSAGES[locale].credit;
  const reasons = [{ code: "WITHDRAWN_BY_CUSTOMER", text: "Você cancelou este pedido." }];
  renderIn(locale, <DecisionCard decision={decision({ outcome: "denied", reasons })} readOnly />);
  expect(screen.getByText(copy.decision.closed)).toBeInTheDocument();
  expect(screen.queryByText(copy.outcome.denied)).toBeNull();
});

describe("o que só aparece quando existe", () => {
  const copy = MESSAGES["pt-BR"].credit;

  it("sem fatores, não inventa a composição do score", () => {
    renderIn("pt-BR", <DecisionCard decision={decision()} readOnly />);
    expect(screen.queryByText(copy.decision.factors)).toBeNull();
  });

  it("com fatores, mostra cada parcela, inclusive a que tira pontos", () => {
    const factors = [
      { code: "income", label: "Renda", points: 32.5, max_points: 160 },
      { code: "debts", label: "Dívidas", points: -40, max_points: 40 },
    ];
    renderIn("pt-BR", <DecisionCard decision={decision({ factors })} readOnly />);
    expect(text()).not.toContain("Renda");
    fireEvent.click(screen.getByRole("button", { name: copy.decision.factors, expanded: false }));
    expect(text()).toContain("Renda32,5 de 160");
    expect(text()).toContain("Dívidas-40 de 40");
  });

  it("a faixa de análise humana depende do dado do servidor", () => {
    const { unmount } = renderIn("pt-BR", <DecisionCard decision={decision()} readOnly />);
    expect(screen.queryByText(copy.bar.review)).toBeNull();
    unmount();
    renderIn("pt-BR", <DecisionCard decision={decision({ review_limit: 1500 })} readOnly />);
    expect(screen.getByText(copy.bar.review)).toBeInTheDocument();
  });

  it("um aumento aprovado diz de quanto para quanto", () => {
    renderIn(
      "pt-BR",
      <DecisionCard
        readOnly
        decision={decision({ outcome: "approved", limit_before: 3000, limit_after: 4500 })}
      />
    );
    expect(text()).toContain("Limite de R$ 3.000,00 para R$ 4.500,00");
  });

  it("a entrevista mostra o score, e não tem valor pedido", () => {
    renderIn(
      "pt-BR",
      <DecisionCard readOnly
        decision={decision({
          kind: "interview",
          outcome: "scored",
          requested: null,
          score_after: 421,
          ceiling: 3000,
        })}
      />
    );
    expect(text()).toContain("Score de 315 para 421");
    expect(screen.queryByText(copy.bar.requested)).toBeNull();
  });

  it("a decisão de uma pessoa traz a justificativa dela", () => {
    renderIn(
      "pt-BR",
      <DecisionCard decision={decision({ decided_by: "analyst", analyst_reason: "Renda conferida." })} readOnly />
    );
    expect(text()).toContain("Decidido por uma pessoaRenda conferida.");
  });

  it("a explicação da política abre no lugar, a pedido", () => {
    renderIn("pt-BR", <DecisionCard decision={decision()} readOnly />);
    const toggle = screen.getByRole("button", { name: copy.decision.about_policy, expanded: false });
    expect(screen.queryByText(copy.decision.about_policy_text)).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(copy.decision.about_policy_text)).toBeInTheDocument();
  });

  it("sem a versão da política, o rodapé não mostra uma chave de tradução", () => {
    renderIn("pt-BR", <DecisionCard decision={decision({ policy_version: "" })} readOnly />);
    expect(text()).not.toContain("credit.");
    expect(text()).not.toContain("R4-ABOVE-CEILING");
  });

  it("quem decidiu vai no pé, antes do protocolo", () => {
    renderIn("pt-BR", <DecisionCard decision={decision()} foot="Decidido por regra" readOnly />);
    expect(text()).toContain(`Decidido por regra${copy.decision.protocol} BA-2026-7F3K9Q`);
  });

  it("sem a folha própria, o valor pedido vai para a legenda e o resto continua", () => {
    renderIn(
      "pt-BR",
      <DecisionCard decision={decision({ review_limit: 1500 })} readOnly forAnalyst bare>
        {"Dossiê"}
      </DecisionCard>
    );
    expect(text()).toMatch(
      /Não aprovadoValor pedidoR\$ 15\.000,00Limite.*Por quê.*DossiêProtocolo BA-2026-7F3K9Q/
    );
  });

  it("as frases do servidor guardam o idioma em que vieram", () => {
    renderIn("en", <DecisionCard decision={decision()} lang="pt-BR" readOnly />);
    expect(screen.getByText(/^Seria preciso um score de 700/).lang).toBe("pt-BR");
  });
});

describe.each(LOCALES)("recusa em uma conta americana (%s)", (locale) => {
  const copy = MESSAGES[locale].credit;
  const denise = {
    country: "US",
    currency: "USD",
    requested: 5000,
    limit_before: 300,
    limit_after: 300,
    ceiling: 500,
    factors: [{ code: "history", label: "Histórico", points: 128.4, max_points: 540 }],
    principal_reasons: [
      { code: "history", label: "Little history with this bank so far" },
      { code: "debts", label: "Debt past due or in collections" },
    ],
  } satisfies Partial<Decision>;
  const show = (overrides: Partial<Decision> = {}) =>
    renderIn(locale, <DecisionCard decision={decision({ ...denise, ...overrides })} readOnly />, "US");
  const why = () =>
    within(screen.getByRole("heading", { name: copy.decision.why }).parentElement!)
      .getAllByRole("listitem")
      .map((item) => item.textContent);

  it("diz os motivos que mais pesaram, e só depois explica o teto", () => {
    show();
    expect(why()).toEqual(denise.principal_reasons.map(({ label }) => label));
    expect(text().indexOf("O valor passa do teto")).toBeGreaterThan(text().indexOf("Debt past due"));
    expect(screen.getByText(copy.decision.demo_notice)).toBeInTheDocument();
  });

  it("escreve os valores em dólares", () => {
    show();
    expect(text()).toContain(copy.bar.requested + (locale === "en" ? "$5,000.00" : "US$ 5.000,00"));
    expect(screen.getByRole("article").querySelector("dl")).not.toHaveTextContent("R$");
  });

  it("sem os motivos principais, ficam os da política", () => {
    show({ principal_reasons: [] });
    expect(why()).toHaveLength(2);
  });

  it("quando uma pessoa recusa, vale o que ela escreveu, e não os pontos", () => {
    show({ decided_by: "analyst", analyst_reason: "Renda não confirmada." });
    expect(screen.getByText("Renda não confirmada.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: copy.decision.why })).toBeNull();
    expect(screen.queryByText(copy.decision.factors)).toBeNull();
  });

  it("um pedido aprovado, ou que a própria pessoa encerrou, não traz o aviso de recusa", () => {
    const { unmount } = show({ outcome: "approved" });
    expect(screen.queryByText(copy.decision.demo_notice)).toBeNull();
    unmount();
    show({ reasons: [{ code: "WITHDRAWN_BY_CUSTOMER", text: "You cancelled this request." }] });
    expect(screen.queryByText(copy.decision.demo_notice)).toBeNull();
  });
});

describe("copiar o protocolo", () => {
  const { decision: copy } = MESSAGES["pt-BR"].credit;
  const button = () => screen.getByRole("button", { name: /BA-2026-7F3K9Q/ });

  it("copia e confirma", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    renderIn("pt-BR", <DecisionCard decision={decision()} readOnly />);
    fireEvent.click(button());
    expect(await screen.findByRole("status")).toHaveTextContent(copy.copied);
    expect(writeText).toHaveBeenCalledWith("BA-2026-7F3K9Q");
  });

  it("sem acesso à área de transferência, diz como copiar à mão", async () => {
    vi.stubGlobal("navigator", {});
    renderIn("pt-BR", <DecisionCard decision={decision()} readOnly />);
    fireEvent.click(button());
    expect(await screen.findByText(copy.copy_failed)).toBeInTheDocument();
  });
});
