import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decision } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { DecisionOutcome } from "@/types/api";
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
    const card = screen.getByRole("article", { name: copy.kind.limit_increase });
    expect(card).toHaveTextContent(copy.outcome.denied);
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

  it("sem a versão da política, o rodapé não mostra uma chave de tradução", () => {
    renderIn("pt-BR", <DecisionCard decision={decision({ policy_version: "" })} readOnly />);
    expect(text()).not.toContain("credit.");
    expect(text()).not.toContain("R4-ABOVE-CEILING");
  });

  it("as frases do servidor guardam o idioma em que vieram", () => {
    renderIn("en", <DecisionCard decision={decision()} lang="pt-BR" readOnly />);
    expect(screen.getByText(/^Seria preciso um score de 700/).lang).toBe("pt-BR");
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
