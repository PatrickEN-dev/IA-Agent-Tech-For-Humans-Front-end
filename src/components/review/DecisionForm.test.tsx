import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DecideResult } from "@/hooks/useReviewCases";
import { decision } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { Locale, ReviewCase, ReviewErrorCode } from "@/types/api";
import { DecisionForm } from "./DecisionForm";

afterEach(cleanup);

const REASON = "Renda conferida com o cliente";

const refused = (code: ReviewErrorCode | null, detail: string | null = null): DecideResult => ({
  ok: false,
  code,
  failure: { reason: "unexpected", detail, retryAfterSeconds: null },
});

function setup(locale: Locale, result: DecideResult = { ok: true }, authority?: number) {
  const onDecide = vi.fn(async () => result);
  const item: ReviewCase = {
    ...decision({ outcome: "pending_review", requested: 20000 }),
    customer_name: "Ana",
    dossier: [],
    authority,
  };
  renderIn(locale, <DecisionForm item={item} onDecide={onDecide} />);
  const copy = MESSAGES[locale].review.decision;
  return {
    onDecide,
    copy,
    reason: screen.getByRole<HTMLTextAreaElement>("textbox", { name: copy.reason }),
    approve: screen.getByRole("button", { name: copy.approve }),
    reject: screen.getByRole("button", { name: copy.reject }),
  };
}

describe.each(LOCALES)("decisão do analista (%s)", (locale) => {
  it("sem motivo não envia: diz o que falta e leva ao campo", () => {
    const { onDecide, reason, approve } = setup(locale);
    fireEvent.change(reason, { target: { value: "  ok ok   " } });
    fireEvent.click(approve);
    expect(onDecide).not.toHaveBeenCalled();
    expect(reason).toHaveFocus();
    expect(reason).toBeInvalid();
    expect(screen.getByRole("alert")).toHaveTextContent("10");

    fireEvent.change(reason, { target: { value: REASON } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("envia a escolha com o motivo sem espaços sobrando", async () => {
    const { onDecide, reason, reject } = setup(locale);
    fireEvent.change(reason, { target: { value: `  ${REASON}\n` } });
    fireEvent.click(reject);
    await vi.waitFor(() => expect(reject).toBeEnabled());
    expect(onDecide).toHaveBeenCalledWith({ decision: "reject", reason: REASON });
  });

  it("acima da alçada, só dá para recusar", async () => {
    const { reason, approve, reject, copy } = setup(locale, refused("above_authority"));
    fireEvent.change(reason, { target: { value: REASON } });
    fireEvent.click(approve);
    expect(await screen.findByRole("alert")).toHaveTextContent(copy.above_authority);
    expect(approve).toBeDisabled();
    expect(reject).toBeEnabled();
    expect(reason).toHaveValue(REASON);
  });

  it("quando o servidor informa a alçada, avisa antes de tentar", () => {
    const { approve, copy } = setup(locale, { ok: true }, 3000);
    expect(approve).toBeDisabled();
    expect(approve).toHaveAccessibleDescription(new RegExp(copy.can_still_reject));
    expect(screen.getByText(/3[.,]000/)).toBeInTheDocument();
  });

  it("um caso decidido em outra tela não oferece mais os botões", async () => {
    const { reason, approve, copy } = setup(locale, refused("already_decided"));
    fireEvent.change(reason, { target: { value: REASON } });
    fireEvent.click(approve);
    expect(await screen.findByRole("alert")).toHaveTextContent(copy.already_decided);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("outra falha mostra o motivo e guarda o texto para tentar de novo", async () => {
    const { reason, approve } = setup(locale, refused(null, "Tente mais tarde"));
    fireEvent.change(reason, { target: { value: REASON } });
    fireEvent.click(approve);
    expect(await screen.findByRole("alert")).toHaveTextContent("Tente mais tarde");
    expect(approve).toBeEnabled();
    expect(reason).toHaveValue(REASON);
  });
});
