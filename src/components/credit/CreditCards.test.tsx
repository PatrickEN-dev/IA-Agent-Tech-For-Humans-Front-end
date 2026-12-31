import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { creditApi } from "@/services/credit.service";
import { decision } from "@/test/builders";
import { MESSAGES, renderIn } from "@/test/render";
import type { AssistantMessage } from "@/types/chat";
import { CreditCards } from "./CreditCards";

const getDecision = vi.spyOn(creditApi, "getDecision");
const { decision: copy, simulator, review } = MESSAGES.en.credit;

const message: AssistantMessage = {
  id: "m1",
  role: "assistant",
  content: "Não aprovado",
  timestamp: null,
  locale: "pt-BR",
  proposedAction: null,
  decision: decision(),
  insight: null,
  trace: null,
};

function show(shown: AssistantMessage, signedIn = true) {
  const onChange = vi.fn();
  const customer = signedIn ? { sessionId: "S1", limitToday: 500, onChange } : null;
  const context = { proposal: null, onResolve: vi.fn(), customer };
  renderIn("en", <CreditCards
      message={shown}
      disabled={false}
      context={context}
      openCase={false}
      first
      animate={false}
    />);
  return onChange;
}

const openSheet = () => fireEvent.click(screen.getByRole("button", { name: copy.see_why }));

beforeEach(() => {
  getDecision.mockReset();
});

afterEach(cleanup);

it("com a tela em outro idioma, busca a decisão de novo nele", async () => {
  const translated = decision({ reasons: [{ code: "X", text: "Above the ceiling." }] });
  getDecision.mockResolvedValue(translated);
  const onChange = show(message);
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(translated, "en"));
  expect(getDecision).toHaveBeenCalledExactlyOnceWith(
    "S1",
    "BA-2026-7F3K9Q",
    expect.objectContaining({ locale: "en" })
  );
});

it("se a busca falha, o card fica como veio e diz o idioma das frases", async () => {
  getDecision.mockRejectedValue(new HttpError("http", 404));
  const onChange = show(message);
  await waitFor(() => expect(getDecision).toHaveBeenCalled());
  openSheet();
  expect(screen.getByText(/^Seria preciso um score de 700/).lang).toBe("pt-BR");
  expect(onChange).not.toHaveBeenCalled();
});

it("uma decisão já traduzida não é buscada outra vez", () => {
  show({ ...message, decisionLocale: "en" });
  expect(getDecision).not.toHaveBeenCalled();
  openSheet();
  expect(screen.getByText(/^Seria preciso um score de 700/).lang).toBe("en");
});

it("depois da despedida fica só o comprovante: qualquer pedido seria recusado", () => {
  show(message, false);
  expect(screen.getByRole("article")).toBeInTheDocument();
  openSheet();
  expect(screen.queryByRole("heading", { name: simulator.title })).toBeNull();
  expect(screen.queryByRole("heading", { name: review.open })).toBeNull();
  expect(getDecision).not.toHaveBeenCalled();
});
