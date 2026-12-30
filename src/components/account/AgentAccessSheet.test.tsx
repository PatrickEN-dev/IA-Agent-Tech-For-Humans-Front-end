import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentAccessControl } from "@/hooks/useAgentAccess";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { AgentAccess, Locale, ProposedAction } from "@/types/api";
import { AgentAccessSheet } from "./AgentAccessSheet";

const ACCESS: AgentAccess = {
  url: "https://banco.example/mcp",
  scopes: ["read", "propose"],
  max_amount: 5000,
  suggested_max: null,
  expires_at: "2026-12-30T18:00:00Z",
  calls: [
    { tool: "get_credit_summary", at: "2026-12-30T17:00:00Z", outcome: "ok" },
    { tool: "propose_limit_increase", at: "2026-12-30T17:05:00Z", outcome: "refused" },
  ],
};

afterEach(cleanup);

function setup(
  locale: Locale,
  state: Partial<AgentAccessControl> = {},
  proposal: ProposedAction | null = null
) {
  const agent: AgentAccessControl = {
    access: { ...ACCESS, expires_at: null, calls: [] },
    active: false,
    token: null,
    busy: false,
    failure: null,
    reload: vi.fn(async () => {}),
    create: vi.fn(async () => {}),
    revoke: vi.fn(async () => {}),
    forgetToken: vi.fn(),
    ...state,
  };
  const onClose = vi.fn();
  renderIn(locale, <AgentAccessSheet agent={agent} proposal={proposal} onClose={onClose} />);
  return { agent, onClose, copy: MESSAGES[locale].agent_access };
}

const text = () => screen.getByRole("dialog").textContent!;

describe.each(LOCALES)("conecte sua IA (%s)", (locale) => {
  it("antes de criar, diz o que o agente pode e o que nunca pode", () => {
    const { copy } = setup(locale);
    for (const line of [copy.scope.read, copy.scope.propose, copy.never_approve]) {
      expect(text()).toContain(line);
    }
  });

  it.each([
    ["12000", 12000],
    ["5.000,00", 5000],
    ["5,000.00", 5000],
    ["R$ 7.500", 7500],
  ])("o valor máximo vale o que parece valer: %s", (typed, amount) => {
    const { agent, copy } = setup(locale);
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: copy.max_amount });
    expect(field.value).toBe(locale === "en" ? "5,000" : "5.000");
    fireEvent.change(field, { target: { value: typed } });
    expect(field.value).toBe(typed);
    fireEvent.submit(field.form!);
    expect(agent.create).toHaveBeenCalledWith(amount);
  });

  it("o valor máximo começa pelo que o servidor sugere para este cliente", () => {
    const { agent, copy } = setup(locale, {
      access: { ...ACCESS, expires_at: null, calls: [], suggested_max: 15000 },
    });
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: copy.max_amount });
    expect(field.value).toBe(locale === "en" ? "15,000" : "15.000");
    fireEvent.change(field, { target: { value: "" } });
    expect(field.value).toBe("");
    fireEvent.change(field, { target: { value: "9000" } });
    fireEvent.submit(field.form!);
    expect(agent.create).toHaveBeenCalledWith(9000);
  });

  it.each(["", "0", "cinco mil"])("sem um valor que se leia, não cria nada: '%s'", (typed) => {
    const { agent, copy } = setup(locale);
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: copy.max_amount });
    fireEvent.change(field, { target: { value: typed } });
    fireEvent.submit(field.form!);
    expect(agent.create).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(copy.max_amount_invalid);
    expect(field).toHaveFocus();
  });

  it("logo depois de criar, o token está no campo e na configuração", () => {
    const { copy } = setup(locale, { access: ACCESS, active: true, token: "t0k" });
    expect(text()).toContain(copy.token_once);
    expect(text()).toContain('"Authorization": "Bearer t0k"');
  });

  it("depois disso, a configuração fica com o lugar do token e a tela diz por quê", () => {
    const { copy } = setup(locale, { access: ACCESS, active: true });
    expect(text()).toContain(copy.token_gone);
    expect(text()).toContain(`Bearer ${copy.token_placeholder}`);
  });

  it("mostra as chamadas da mais nova para a mais velha, com o resultado em palavras", () => {
    const { copy } = setup(locale, { access: ACCESS, active: true });
    const [first, second] = screen.getAllByText(/get_credit_summary|propose_limit_increase/);
    expect(first).toHaveTextContent("propose_limit_increase");
    expect(first.closest("li")).toHaveTextContent(copy.outcome.refused);
    expect(second.closest("li")).toHaveTextContent(copy.outcome.ok);
  });

  it("só um clique que começa fora fecha: arrastar a seleção do token para fora não", () => {
    const { onClose } = setup(locale, { access: ACCESS, active: true, token: "t0k" });
    const dialog = screen.getByRole<HTMLDialogElement>("dialog");
    fireEvent.pointerDown(screen.getByText("t0k"));
    fireEvent.click(dialog);
    expect(dialog.open).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(dialog);
    fireEvent.click(dialog);
    expect(dialog.open).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("se copiar falhar, diz isso e deixa o texto selecionado", async () => {
    const { copy } = setup(locale, { access: ACCESS, active: true, token: "t0k" });
    fireEvent.click(
      screen.getByRole("button", { name: copy.copy_of.replace("{what}", copy.token) })
    );
    expect(await screen.findByText(copy.copy_failed)).toBeInTheDocument();
    expect(window.getSelection()?.toString()).toBe("t0k");
  });

  it("revoga, e avisa quando um pedido do agente espera na conversa", () => {
    const proposal = { id: "a1", origin: "external_agent" } as ProposedAction;
    const { agent, onClose, copy } = setup(locale, { access: ACCESS, active: true }, proposal);
    fireEvent.click(screen.getByRole("button", { name: copy.revoke }));
    expect(agent.revoke).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: copy.see_request }));
    expect(onClose).toHaveBeenCalled();
  });
});
