import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProposalStatus } from "@/lib/credit/proposals";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { Locale, ProposedAction } from "@/types/api";
import { ConfirmCard } from "./ConfirmCard";

const NOW = new Date("2026-12-30T12:00:00Z");

const ACTION: ProposedAction = {
  id: "a1",
  type: "limit_increase",
  current: 3000,
  proposed: 4500,
  expected_outcome: "approved",
  expires_at: "2026-12-30T12:10:00Z",
  origin: "chat",
};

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

it("um prazo ilegível não vira uma hora inválida nem tranca a proposta", () => {
  show("pt-BR", { expires_at: "amanhã" });
  expect(screen.getAllByRole("button")).toHaveLength(2);
  expect(screen.getByRole("group")).not.toHaveTextContent(/Invalid|NaN/);
});
