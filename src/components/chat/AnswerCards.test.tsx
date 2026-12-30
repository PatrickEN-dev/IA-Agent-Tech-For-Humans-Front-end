import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { AssistantMessage } from "@/types/chat";
import { AnswerCards, type AnswerCardsProps } from "./AnswerCards";

const message: AssistantMessage = {
  id: "m1",
  role: "assistant",
  content: "Olá",
  timestamp: null,
  locale: "pt-BR",
  proposedAction: null,
  decision: null,
  insight: { code: "room", message: "Você tem espaço no teto.", action: "solicitar_aumento" },
  trace: null,
};

const card = (props: Partial<AnswerCardsProps> = {}) => (
  <AnswerCards message={message} isLatest disabled={false} onChip={vi.fn()} {...props} />
);

afterEach(cleanup);

describe.each(LOCALES)("aviso abaixo da resposta (%s)", (locale) => {
  const { label } = MESSAGES[locale].chips.solicitar_aumento;

  it("sugere o serviço no idioma da tela, e o texto guarda o idioma em que veio", () => {
    const onChip = vi.fn();
    renderIn(locale, card({ onChip }));
    fireEvent.click(screen.getByRole("button", { name: label }));

    expect(onChip).toHaveBeenCalledWith("solicitar_aumento");
    expect(screen.getByText("Você tem espaço no teto.").lang).toBe("pt-BR");
  });

  it("em uma resposta antiga o aviso fica, mas sem botão", () => {
    renderIn(locale, card({ isLatest: false }));
    expect(screen.getByText("Você tem espaço no teto.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("uma ação que esta versão não conhece não vira um botão quebrado", () => {
    const insight = { ...message.insight!, action: "acao_do_futuro" };
    renderIn(locale, card({ message: { ...message, insight } }));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("sem nada além do texto, não desenha nada", () => {
    const { container } = renderIn(locale, card({ message: { ...message, insight: null } }));
    expect(container).toBeEmptyDOMElement();
  });
});

describe.each(LOCALES)("quando outra pessoa entra na conversa (%s)", (locale) => {
  const { handoff, urgent } = MESSAGES[locale].review;
  const plain = { ...message, insight: null };

  it("o pedido em aberto leva à mesa do analista, e os outros não", () => {
    renderIn(locale, card({ message: plain, openCase: "m1" }));
    expect(screen.getByRole("link", { name: handoff.action })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/review$/)
    );
    cleanup();
    renderIn(locale, card({ message: plain, openCase: "m2" }));
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("um caso de segurança diz que este banco não existe, e não vira uma dica", () => {
    const insight = { code: "urgent_security", message: "Anotado.", action: "solicitar_aumento" };
    renderIn(locale, card({ message: { ...message, insight } }));
    expect(screen.getByText(urgent.title)).toBeInTheDocument();
    expect(screen.queryByText("Anotado.")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
