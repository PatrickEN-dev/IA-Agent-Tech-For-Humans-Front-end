import { cleanup, fireEvent, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { Locale } from "@/types/api";
import { ChatInput } from "./ChatInput";

afterEach(cleanup);

function setup(locale: Locale, savedDraft = "") {
  const onSend = vi.fn();
  const onDraft = vi.fn();
  renderIn(
    locale,
    <ChatInput
      inputRef={createRef<HTMLInputElement>()}
      state="authenticated"
      expects={null}
      pending={false}
      notice={null}
      savedDraft={savedDraft}
      onDraft={onDraft}
      onSend={onSend}
    />
  );
  const field = screen.getByRole<HTMLInputElement>("textbox");
  const type = (value: string) => fireEvent.change(field, { target: { value } });
  const submit = () => fireEvent.submit(field.form!);
  return { field, type, submit, onSend, onDraft };
}

it.each(LOCALES)("na pergunta do trabalho, explica CLT e MEI (%s)", (locale) => {
  renderIn(
    locale,
    <ChatInput
      inputRef={createRef<HTMLInputElement>()}
      state="interview_employment"
      expects="employment"
      pending={false}
      notice={null}
      savedDraft=""
      onDraft={vi.fn()}
      onSend={vi.fn()}
    />
  );
  const { employment } = MESSAGES[locale].composer.hint;
  expect(screen.getByRole("textbox")).toHaveAccessibleDescription(expect.stringContaining(employment));
});

describe.each(LOCALES)("campo de mensagem (%s)", (locale) => {
  const limit = locale === "en" ? "1,000" : "1.000";

  it("um texto longo demais fica inteiro no campo, explicado, e não é enviado pela metade", () => {
    const { field, type, submit, onSend } = setup(locale);
    type("x".repeat(1001));
    submit();

    expect(field.value).toHaveLength(1001);
    expect(field).toBeInvalid();
    expect(screen.getByRole("alert")).toHaveTextContent(limit);
    expect(onSend).not.toHaveBeenCalled();
  });

  it("no limite exato, envia", () => {
    const { type, submit, onSend } = setup(locale);
    type("x".repeat(1000));
    submit();
    expect(onSend).toHaveBeenCalledWith("x".repeat(1000));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("volta com o rascunho, avisa a cada mudança e o limpa ao enviar", () => {
    const { field, type, submit, onDraft } = setup(locale, "quero");
    expect(field).toHaveValue("quero");
    type("quero 10 mil");
    expect(onDraft).toHaveBeenLastCalledWith("quero 10 mil");
    submit();
    expect(onDraft).toHaveBeenLastCalledWith("");
    expect(field).toHaveAccessibleName(MESSAGES[locale].composer.label);
  });
});
