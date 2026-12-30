import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INITIAL_STATE, type ConversationState } from "@/lib/conversation/store";
import { SCENARIOS } from "@/lib/scenarios";
import { persona } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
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
    const chosen = rows.getByRole("button", { name: copy.scene.denial.title });
    expect(chosen).toHaveAccessibleDescription(`${copy.scene.denial.text} ${copy.queued}`);
    expect(screen.getByText(new RegExp(copy.wake.text))).toHaveTextContent(copy.wake.queued);
    // O foco continua no botão, e quem usa leitor de tela precisa ouvir que o clique valeu.
    expect(screen.getByRole("status")).toHaveTextContent(copy.queued);

    fireEvent.click(rows.getByRole("button", { name: copy.scene.review.title }));
    expect(onChoose).toHaveBeenCalledWith("review");
  });

  it("um servidor que responde logo não mostra aviso nenhum", () => {
    picker({ pending: true, waitingSince: Date.now() });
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

  it("um roteiro sem o seu cliente some, e o laboratório é um link", () => {
    const { rows } = picker(AWAKE);
    expect(rows.getAllByRole("button")).toHaveLength(1);
    expect(rows.getByRole("link")).toHaveAttribute(
      "href",
      expect.stringMatching(/\/how-it-works#lab$/)
    );
  });

  it("a lista diz o que cada cliente mostra, e só os números sem o código", () => {
    const onSelect = vi.fn();
    const old = persona({ id: "antiga", nome: "Ana Lima" });
    renderIn(locale, <PersonaList personas={[MARIA, old]} onSelect={onSelect} />);
    const [first, second] = screen.getAllByRole("button");
    expect(first).toHaveTextContent(copy.goal.denied);
    expect(first).toHaveTextContent(/315.*R\$\s500[.,]00.*R\$\s1[.,]000[.,]00/);
    expect(second).not.toHaveTextContent(copy.goal.denied);
    fireEvent.click(second);
    expect(onSelect).toHaveBeenCalledWith("antiga");
  });

  describe("passo a passo", () => {
    function guide(id: "denial" | "review" | "cost", index: number, extra = {}) {
      const { steps } = SCENARIOS[id];
      const handlers = { onSend: vi.fn(), onLeave: vi.fn(), onAnother: vi.fn() };
      const progress = {
        id,
        index,
        total: steps.length,
        step: steps[index] ?? null,
        blocked: false,
        ...extra,
      };
      const hasEvidence = !("noEvidence" in extra);
      renderIn(locale, <SceneGuide progress={progress} hasEvidence={hasEvidence} {...handlers} />);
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
      guide("cost", 3);
      expect(screen.getByText(copy.guide.note.cost_end)).toBeVisible();
      cleanup();
      const { onAnother } = guide("cost", 3, { noEvidence: true });
      expect(screen.queryByText(copy.guide.note.cost_end)).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: copy.guide.another }));
      expect(onAnother).toHaveBeenCalledTimes(1);
    });
  });
});
