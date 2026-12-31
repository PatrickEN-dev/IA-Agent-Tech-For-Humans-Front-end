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

let cases = 0;

function setup(locale: Locale, result: DecideResult = { ok: true }, authority?: number) {
  const onDecide = vi.fn(async () => result);
  // Um protocolo por teste: o motivo não enviado fica guardado por pedido.
  cases += 1;
  const item: ReviewCase = {
    ...decision({ protocol: `BA-${cases}`, outcome: "pending_review", requested: 20000 }),
    customer_name: "Ana",
    dossier: [],
    authority,
  };
  renderIn(locale, <DecisionForm item={item} onDecide={onDecide} />);
  const copy = MESSAGES[locale].review.decision;
  return {
    item,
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
    fireEvent.click(reject);
    await vi.waitFor(() => expect(reject).toHaveAttribute("aria-disabled", "false"));
    // O segundo clique, com o primeiro ainda no ar, não decide de novo.
    expect(onDecide).toHaveBeenCalledExactlyOnceWith({ decision: "reject", reason: REASON });
  });

  it("com um Social Security no motivo não envia, e o resto do texto fica", async () => {
    const { onDecide, reason, approve, reject } = setup(locale);
    const text = "Renda conferida, 000-12-3456, com o cliente";
    fireEvent.change(reason, { target: { value: text } });
    expect(screen.getByRole("alert")).toHaveTextContent(MESSAGES[locale].errors.ssn_in_text);
    expect(reason).toBeInvalid();
    for (const button of [approve, reject]) {
      expect(button).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(button);
    }
    expect(onDecide).not.toHaveBeenCalled();
    expect(reason).toHaveValue(text);

    fireEvent.change(reason, { target: { value: REASON } });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(approve);
    await vi.waitFor(() => expect(onDecide).toHaveBeenCalledTimes(1));
  });

  it("acima da alçada, só dá para recusar", async () => {
    const { onDecide, reason, approve, reject, copy } = setup(locale, refused("above_authority"));
    fireEvent.change(reason, { target: { value: REASON } });
    fireEvent.click(approve);
    expect(await screen.findByRole("alert")).toHaveTextContent(copy.above_authority);
    expect(approve).toHaveAttribute("aria-disabled", "true");
    expect(reject).toHaveAttribute("aria-disabled", "false");
    fireEvent.click(approve);
    expect(onDecide).toHaveBeenCalledTimes(1);
    expect(reason).toHaveValue(REASON);
  });

  it("quando o servidor informa a alçada, avisa antes de tentar", () => {
    const { approve, copy } = setup(locale, { ok: true }, 3000);
    expect(approve).toHaveAttribute("aria-disabled", "true");
    expect(approve).toHaveAccessibleDescription(new RegExp(copy.can_still_reject));
    expect(screen.getByText(/3[.,]000/)).toBeInTheDocument();
  });

  it("a alçada continua valendo quando a recusa seguinte falha por outro motivo", async () => {
    const { onDecide, reason, approve, reject, copy } = setup(locale, refused("above_authority"));
    fireEvent.change(reason, { target: { value: REASON } });
    fireEvent.click(approve);
    await screen.findByRole("alert");

    onDecide.mockResolvedValueOnce(refused(null, "Tente mais tarde"));
    fireEvent.click(reject);
    expect(await screen.findByText("Tente mais tarde")).toBeInTheDocument();
    expect(screen.getByText(new RegExp(copy.can_still_reject))).toBeInTheDocument();
    expect(approve).toHaveAttribute("aria-disabled", "true");
  });

  it("um pedido que já tinha fechado não oferece os botões, só a volta, com o foco no aviso", async () => {
    const { reason, approve, copy } = setup(locale, refused("already_decided"));
    fireEvent.change(reason, { target: { value: REASON } });
    fireEvent.click(approve);
    await vi.waitFor(() => expect(screen.getByText(copy.already_decided)).toHaveFocus());
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: MESSAGES[locale].review.back })).toBeInTheDocument();
  });

  it("trocar de idioma ou de caso não apaga o motivo escrito, e enviar o esquece", async () => {
    const { item, onDecide, reason } = setup(locale);
    fireEvent.change(reason, { target: { value: REASON } });
    cleanup();

    const other = locale === "en" ? "pt-BR" : "en";
    const t = MESSAGES[other].review.decision;
    renderIn(other, <DecisionForm item={item} onDecide={onDecide} />);
    const field = () => screen.getByRole("textbox", { name: t.reason });
    expect(field()).toHaveValue(REASON);
    const send = screen.getByRole("button", { name: t.approve });
    fireEvent.click(send);
    await vi.waitFor(() => expect(send).toHaveAttribute("aria-disabled", "false"));
    cleanup();
    renderIn(other, <DecisionForm item={item} onDecide={onDecide} />);
    expect(field()).toHaveValue("");
  });

  it("outra falha mostra o motivo e guarda o texto para tentar de novo", async () => {
    const { reason, approve } = setup(locale, refused(null, "Tente mais tarde"));
    fireEvent.change(reason, { target: { value: REASON } });
    fireEvent.click(approve);
    expect(await screen.findByRole("alert")).toHaveTextContent("Tente mais tarde");
    expect(approve).toHaveAttribute("aria-disabled", "false");
    expect(reason).toHaveValue(REASON);
  });
});
