import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INITIAL_STATE, type ConversationState } from "@/lib/conversation/state";
import { SCENARIOS } from "@/lib/scenarios";
import { setBehindTheScenes } from "@/components/trace/behindTheScenes";
import { TracePanel } from "@/components/trace/TracePanel";
import { persona, turnTrace } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { TurnTrace } from "@/types/api";
import { PersonaList } from "./PersonaList";
import { SceneGuide } from "./SceneGuide";
import { ScenarioPicker } from "./ScenarioPicker";

afterEach(cleanup);

const MARIA = persona({ id: "maria", goal_code: "denied" });
const AWAKE: Partial<ConversationState> = {
  phase: "ready",
  demoStatus: "ready",
  demo: { personas: [MARIA], notice: null, signupEnabled: true },
};
const ASLEEP: Partial<ConversationState> = { pending: true, slow: true, waitingSince: Date.now() };

describe.each(LOCALES)("tela inicial (%s)", (locale) => {
  const copy = MESSAGES[locale].entry;

  function picker(changes: Partial<ConversationState>, queued: "denial" | null = null) {
    const handlers = { onChoose: vi.fn(), onSelectPersona: vi.fn(), onRetry: vi.fn() };
    const chat = { ...INITIAL_STATE, ...changes };
    renderIn(locale, <ScenarioPicker chat={chat} queued={queued} {...handlers} />);
    return { ...handlers, rows: within(screen.getByRole("list", { name: copy.scenes })) };
  }

  it("com o servidor dormindo, os roteiros funcionam e a espera é explicada", () => {
    const { rows, onChoose } = picker(ASLEEP, "denial");
    expect(rows.getAllByRole("listitem")).toHaveLength(4);
    const chosen = rows.getByRole("link", { name: copy.scene.denial.title });
    expect(rows.queryByText(copy.start)).toBeNull();
    expect(chosen).toHaveAccessibleDescription(`${copy.scene.denial.text} ${copy.queued}`);
    expect(screen.getByText(new RegExp(copy.wake.text))).toHaveTextContent(copy.wake.queued);
    // O foco continua no botão, e quem usa leitor de tela precisa ouvir que o clique valeu.
    expect(screen.getByRole("status")).toHaveTextContent(copy.queued);

    fireEvent.click(rows.getByRole("link", { name: copy.scene.review.title }));
    expect(onChoose).toHaveBeenCalledWith("review");
  });

  it("quem ouviu que o servidor estava acordando ouve também que ele acordou", () => {
    const handlers = { onChoose: vi.fn(), onSelectPersona: vi.fn(), onRetry: vi.fn() };
    const at = (changes: Partial<ConversationState>) => (
      <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
        <ScenarioPicker chat={{ ...INITIAL_STATE, ...changes }} queued={null} {...handlers} />
      </NextIntlClientProvider>
    );
    const { rerender } = render(at(ASLEEP));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    rerender(at(AWAKE));
    expect(screen.getByRole("status")).toHaveTextContent(copy.wake.ready);
  });

  it("quem não esperou não ouve nada sobre o servidor", () => {
    picker(AWAKE);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("terminada a entrada, não volta a dizer que falta o servidor responder", () => {
    picker({ ...AWAKE, pending: false }, "denial");
    expect(screen.getByRole("status")).not.toHaveTextContent(copy.queued);
  });

  it("um servidor que responde logo não mostra aviso nenhum", () => {
    const { rows } = picker({ pending: true, waitingSince: Date.now() });
    // O convite para começar está em uma linha só, e não muda o nome dela no leitor de tela.
    expect(rows.getAllByText(copy.start)).toHaveLength(1);
    expect(rows.getByRole("link", { name: copy.scene.denial.title })).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.queryByText(new RegExp(copy.wake.text))).toBeNull();
  });

  it("se ele nunca acordar, diz isso, deixa tentar de novo e aponta o que dá para ler", () => {
    const failure = { reason: "timeout", detail: null, retryAfterSeconds: null } as const;
    const { rows, onRetry } = picker({ phase: "failed", failure });
    const alert = within(screen.getByRole("alert"));
    expect(alert.getByRole("link", { name: /^(como funciona|how it works)$/ })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/how-it-works$/)
    );
    fireEvent.click(alert.getByRole("button"));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(rows.getAllByRole("listitem")).toHaveLength(4);
  });

  it("um roteiro sem o seu cliente some, e toda linha tem um endereço que funciona sem o app", () => {
    const { rows } = picker(AWAKE);
    const prefix = locale === "en" ? "/en" : "/pt";
    expect(rows.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      `${prefix}?scene=denial`,
      `${prefix}/how-it-works#lab`,
    ]);
  });

  it("com Ctrl ou Cmd o roteiro abre em outra aba, e esta fica como está", () => {
    const { rows, onChoose } = picker(AWAKE);
    const row = rows.getByRole("link", { name: copy.scene.denial.title });
    expect(fireEvent.click(row, { ctrlKey: true })).toBe(true);
    expect(onChoose).not.toHaveBeenCalled();
    expect(fireEvent.click(row)).toBe(false);
    expect(onChoose).toHaveBeenCalledWith("denial");
  });

  it("a lista diz o que cada cliente mostra, e só os números sem o código", () => {
    const onSelect = vi.fn();
    const old = persona({ id: "antiga", nome: "Ana Lima", goal_code: undefined });
    renderIn(locale, <PersonaList personas={[MARIA, old]} onSelect={onSelect} />);
    const [first, second] = screen.getAllByRole("button");
    expect(first).toHaveTextContent(copy.goal.denied);
    expect(first).toHaveTextContent(/315.*R\$\s500[.,]00.*R\$\s1[.,]000[.,]00/);
    expect(second).not.toHaveTextContent(copy.goal.denied);
    fireEvent.click(second);
    expect(onSelect).toHaveBeenCalledWith("antiga");
  });

  describe("passo a passo", () => {
    interface GuideOptions {
      blocked?: boolean;
      hasDecision?: boolean;
      trace?: TurnTrace | null;
    }

    function guide(
      id: "denial" | "review" | "cost",
      index: number,
      { blocked = false, hasDecision = true, trace = turnTrace() }: GuideOptions = {}
    ) {
      const { steps } = SCENARIOS[id];
      const handlers = { onSend: vi.fn(), onLeave: vi.fn(), onAnother: vi.fn() };
      const progress = {
        id,
        index,
        total: steps.length,
        step: steps[index] ?? null,
        blocked,
      };
      renderIn(
        locale,
        <SceneGuide progress={progress} trace={trace} hasDecision={hasDecision} {...handlers} />
      );
      return handlers;
    }

    it("mostra a frase exata que o clique manda, e não manda com uma resposta a caminho", () => {
      const text = SCENARIOS.denial.steps[0];
      const { onSend } = guide("denial", 0);
      const button = screen.getByRole("button", { name: /“/ });
      expect(button).toHaveTextContent(text.kind === "message" ? text.text[locale] : "");
      fireEvent.click(button);
      expect(onSend).toHaveBeenCalledTimes(1);

      cleanup();
      const blocked = guide("denial", 0, { blocked: true });
      fireEvent.click(screen.getByRole("button", { name: /“/ }));
      expect(blocked.onSend).not.toHaveBeenCalled();
    });

    it("na confirmação não repete o botão que o card já tem", () => {
      guide("review", 1);
      expect(screen.getByText(copy.guide.note.review_confirm)).toBeVisible();
      expect(screen.getAllByRole("button")).toHaveLength(1);
    });

    it("depois do envio, leva à mesa de análise", () => {
      guide("review", 2);
      expect(screen.getByRole("link", { name: copy.guide.open_review })).toHaveAttribute(
        "href",
        expect.stringMatching(/\/review$/)
      );
    });

    it("no fim só fala do card que está na tela", () => {
      guide("denial", 2);
      expect(screen.getByText(copy.guide.note.denial_end)).toBeVisible();
      cleanup();
      guide("denial", 2, { hasDecision: false });
      expect(screen.queryByText(copy.guide.note.denial_end)).toBeNull();
      cleanup();
      const { onAnother } = guide("cost", 3, { trace: null });
      expect(screen.queryByText(copy.guide.note.cost_end)).toBeNull();
      expect(screen.queryByRole("button", { name: copy.guide.open_trace })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: copy.guide.another }));
      expect(onAnother).toHaveBeenCalledTimes(1);
    });

    it("o roteiro do custo religa os bastidores e, no fim, abre os da última resposta", () => {
      setBehindTheScenes(false);
      renderIn(locale, <TracePanel trace={turnTrace()} />);
      expect(screen.queryByRole("button")).toBeNull();

      guide("cost", 3);
      expect(screen.getByText(copy.guide.note.cost_end)).toBeVisible();
      // A linha da resposta voltou, e o botão do roteiro abre o mesmo painel que ela.
      expect(screen.getByText(MESSAGES[locale].trace.no_model, { exact: false })).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: copy.guide.open_trace }));
      const sheet = screen.getByRole("dialog", { name: MESSAGES[locale].trace.title });
      expect(sheet).toHaveTextContent(MESSAGES[locale].trace.understood.rule);
    });
  });
});
