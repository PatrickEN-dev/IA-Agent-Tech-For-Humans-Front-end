import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProposalStatus } from "@/lib/credit/proposals";
import { proposal } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { Locale, ProposedAction } from "@/types/api";
import { ConfirmCard } from "./ConfirmCard";

const NOW = new Date("2026-12-30T12:00:00Z");

const ACTION = proposal({ expires_at: "2026-12-30T12:10:00Z" });

function show(
  locale: Locale,
  { status = "open" as ProposalStatus, disabled = false, ...action }: Partial<ProposedAction> & {
    status?: ProposalStatus;
    disabled?: boolean;
  } = {}
) {
  const onResolve = vi.fn();
  const proposal = { action: { ...ACTION, ...action }, status };
  renderIn(locale, <ConfirmCard proposal={proposal} disabled={disabled} onResolve={onResolve} />);
  return onResolve;
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe.each(LOCALES)("card de confirmação (%s)", (locale) => {
  const copy = MESSAGES[locale].credit;

  it("diz o que muda e o que deve acontecer, e cada botão resolve a ação", () => {
    const onResolve = show(locale);
    const card = screen.getByRole("group", { name: copy.kind.limit_increase });
    const change = locale === "en" ? /R\$ 3,000\.00 to R\$ 4,500\.00/ : /R\$ 3\.000,00 para R\$ 4\.500,00/;
    expect(card).toHaveTextContent(change);
    expect(card).toHaveTextContent(copy.confirm.expected.approved);

    fireEvent.click(screen.getByRole("button", { name: copy.confirm.confirm }));
    fireEvent.click(screen.getByRole("button", { name: copy.confirm.reject }));
    expect(onResolve.mock.calls).toEqual([["confirm"], ["reject"]]);
  });

  it("vence sozinho, com a tela parada", () => {
    show(locale);
    act(() => vi.advanceTimersByTime(10 * 60_000 + 1));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(copy.confirm.ending.expired);
  });

  it("sem saber se o clique chegou, não diz que nada mudou nem vence", () => {
    show(locale, { status: "unanswered" });
    act(() => vi.advanceTimersByTime(10 * 60_000 + 1));
    expect(screen.getAllByRole("button")).toHaveLength(2);
    const card = screen.getByRole("group");
    expect(card).toHaveTextContent(copy.confirm.unanswered);
    expect(card).not.toHaveTextContent(copy.confirm.nothing_yet);
  });

  it.each(["confirmed", "rejected", "closed"] as const)("%s fica como registro", (status) => {
    show(locale, { status });
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(copy.confirm.ending[status]);
    expect(screen.queryByText(copy.confirm.expected.approved)).toBeNull();
  });

  it("o pedido de um agente externo vem identificado", () => {
    show(locale, { origin: "external_agent" });
    expect(screen.getByRole("group")).toHaveTextContent(copy.confirm.external_agent);
  });

  it("em uma conta americana, o valor vem em dólares", () => {
    show(locale, { country: "US" });
    const change = locale === "en" ? "$3,000.00 to $4,500.00" : "US$ 3.000,00 para US$ 4.500,00";
    expect(screen.getByRole("group")).toHaveTextContent(change);
  });

  it("a atualização de perfil não fala em valores", () => {
    show(locale, { type: "profile_update", current: null, proposed: null, expected_outcome: null });
    expect(screen.getByRole("group", { name: copy.confirm.profile_title })).toHaveTextContent(
      copy.confirm.profile_effect
    );
    expect(screen.getByRole("group")).not.toHaveTextContent("R$");
  });
});

it.each([{ status: "sending" as const }, { disabled: true }])(
  "com uma resposta a caminho (%j) um segundo clique não faz nada",
  (props) => {
    const onResolve = show("pt-BR", props);
    screen.getAllByRole("button").forEach((button) => fireEvent.click(button));
    expect(onResolve).not.toHaveBeenCalled();
  }
);

// Com o relógio do aparelho adiantado, toda proposta chegaria "vencida".
it.each(["amanhã", "2026-12-30T11:59:00Z"])(
  "um prazo que não serve (%s) não aparece nem tranca a proposta",
  (expires_at) => {
    show("pt-BR", { expires_at });
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.getByRole("group")).toHaveTextContent(MESSAGES["pt-BR"].credit.confirm.nothing_yet);
    expect(screen.getByRole("group")).not.toHaveTextContent(/Invalid|NaN|\d\d:\d\d/);
  }
);
