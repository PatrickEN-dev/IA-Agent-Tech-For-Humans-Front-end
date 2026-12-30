import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hasTrace } from "@/lib/conversation/selectors";
import { turnTrace } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { TurnTrace } from "@/types/api";
import type { ChatMessage } from "@/types/chat";
import { setBehindTheScenes } from "./behindTheScenes";
import { BehindTheScenesSwitch } from "./BehindTheScenesSwitch";
import { TracePanel } from "./TracePanel";

beforeEach(() => act(() => setBehindTheScenes(true)));
afterEach(cleanup);

const LINE = { "pt-BR": "Regra · 3 ms · sem modelo", en: "Rule · 3 ms · no model" };

describe.each(LOCALES)("bastidores (%s)", (locale) => {
  const copy = MESSAGES[locale].trace;
  const open = (trace: TurnTrace) => {
    renderIn(locale, <TracePanel trace={trace} />);
    fireEvent.click(screen.getByRole("button"));
    return within(screen.getByRole("dialog", { name: copy.title }));
  };

  it("resume a decisão em uma linha e abre os detalhes", () => {
    renderIn(locale, <TracePanel trace={turnTrace()} />);
    const line = screen.getByRole("button", {
      name: (name) => name.replace(/\s+/g, " ") === `${copy.prefix} ${LINE[locale]}`,
    });
    expect(line).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(line);
    expect(line).toHaveAttribute("aria-expanded", "true");
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByText(copy.understood.rule)).toBeInTheDocument();
    expect(sheet.getByText(copy.author.code)).toBeInTheDocument();
    expect(sheet.getByText(/^consultar o limite/)).toBeInTheDocument();
    expect(sheet.getByText(copy.status.skipped)).toBeInTheDocument();

    fireEvent.click(sheet.getByRole("button", { name: MESSAGES[locale].sheet.close }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(line).toHaveAttribute("aria-expanded", "false");
  });

  it("mostra o registro inteiro só para quem pede", () => {
    const sheet = open(turnTrace());
    expect(sheet.queryByText(/"request_id"/)).toBeNull();
    fireEvent.click(sheet.getByRole("button", { name: copy.json }));
    expect(sheet.getByText(/"request_id": "req-1"/)).toBeInTheDocument();
  });

  it("conta a chamada ao modelo e o custo quando houve", () => {
    const llm = { calls: 1, model: "modelo-x", input_tokens: 212, output_tokens: 18, cost_usd: 0.000042 };
    const sheet = open(turnTrace({ decided_by: "model", total_ms: 1240, llm }));
    const price = locale === "en" ? "US$ 0.000042" : "US$ 0,000042";
    expect(sheet.getByText(/modelo-x/)).toHaveTextContent(price);
    // O preço também está na linha: um dos roteiros promete comparar o custo de cada resposta.
    const line = screen.getByRole("button", { name: new RegExp(copy.prefix), hidden: true });
    expect(line).toHaveTextContent(price);
    expect(sheet.getByText(copy.understood.model)).toBeInTheDocument();
  });

  it("diz que a abertura do modelo foi recusada", () => {
    const guard = { kind: "guard", label: "Guarda", detail: "", ms: 0.1, status: "rejected" } as const;
    const sheet = open(turnTrace({ steps: [guard] }));
    expect(sheet.getByText(copy.author.opening_dropped)).toBeInTheDocument();
    expect(sheet.getByText(copy.status.rejected)).toBeInTheDocument();
  });

  it("cita a versão da política quando ela fez as contas", () => {
    expect(open(turnTrace({ policy_version: "2027.1" })).getByText(/2027\.1/)).toBeInTheDocument();
  });

  it("o interruptor esconde a linha, e a escolha fica guardada", () => {
    renderIn(
      locale,
      <>
        <BehindTheScenesSwitch />
        <TracePanel trace={turnTrace()} />
      </>
    );
    const toggle = screen.getByRole("switch", { name: copy.switch, checked: true });
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(screen.queryByText(LINE[locale])).toBeNull();
    expect(localStorage.getItem("behind_the_scenes")).toBe("off");
  });
});

it.each([
  ["sem registro", null],
  ["com um registro pela metade", { request_id: "req-1" } as TurnTrace],
])("%s, não desenha nada", (_, trace) => {
  const { container } = renderIn("pt-BR", <TracePanel trace={trace} />);
  expect(container).toBeEmptyDOMElement();
});

it("um passo nulo, sem tempo ou com um estado novo não quebra o painel", () => {
  const steps = [null, { kind: "tool", label: "Câmbio", detail: "USD/BRL", status: "retried" }];
  renderIn("en", <TracePanel trace={turnTrace({ steps: steps as unknown as TurnTrace["steps"] })} />);
  fireEvent.click(screen.getByRole("button"));
  const [step, ...others] = within(screen.getByRole("dialog")).getAllByRole("listitem");
  expect(others).toHaveLength(0);
  expect(step).toHaveTextContent(/^CâmbioUSD\/BRL$/);
});

it("textos e contagens que não vieram não derrubam a conversa nem viram NaN", () => {
  const broken = {
    ...turnTrace({ decided_by: "model" }),
    policy_version: { a: 1 },
    steps: [{ kind: "guard", label: "Guarda", detail: { a: 1 }, ms: "2", status: "ok" }],
    llm: { calls: 2, model: { a: 1 }, output_tokens: 5, cost_usd: 0.0001 },
  };
  renderIn("en", <TracePanel trace={broken as unknown as TurnTrace} />);
  fireEvent.click(screen.getByRole("button"));
  const sheet = screen.getByRole("dialog");
  expect(sheet).toHaveTextContent(MESSAGES.en.trace.the_model);
  expect(sheet).not.toHaveTextContent(/NaN|undefined|object|US\$/);
});

it("o interruptor só aparece se alguma resposta tem o que mostrar", () => {
  const answer = (trace: unknown) => ({ role: "assistant", trace }) as ChatMessage;
  expect(hasTrace([answer(null), answer({ request_id: "req-1" })])).toBe(false);
  expect(hasTrace([answer(null), answer(turnTrace())])).toBe(true);
});

it("uma origem que esta versão não conhece não quebra a linha", () => {
  const trace = turnTrace({ decided_by: "futuro" as TurnTrace["decided_by"], total_ms: 0.3 });
  renderIn("en", <TracePanel trace={trace} />);
  expect(screen.getByText("Another source · under 1 ms · no model")).toBeInTheDocument();
});
