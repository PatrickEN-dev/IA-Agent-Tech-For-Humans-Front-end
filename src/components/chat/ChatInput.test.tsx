import { cleanup, fireEvent, screen } from "@testing-library/react";
import { createRef, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_SESSION, type SessionView } from "@/lib/conversation/state";
import { LOCALES, MESSAGES, renderIn, US_MESSAGES } from "@/test/render";
import type { Country, Locale } from "@/types/api";
import { ChatInput } from "./ChatInput";

afterEach(cleanup);

const SIGNED_IN: Partial<SessionView> = { state: "authenticated", authenticated: true };
const ASKS_CPF: Partial<SessionView> = { state: "collecting_cpf", expects: "cpf" };
const ASKS_ID: Partial<SessionView> = { state: "collecting_cpf", expects: "customer_id" };

interface Options {
  country?: Country;
  savedDraft?: string;
  replies?: ReactNode;
  pending?: boolean;
}

function setup(
  locale: Locale,
  session: Partial<SessionView> = SIGNED_IN,
  { country = "BR", savedDraft = "", replies, pending = false }: Options = {}
) {
  const onSend = vi.fn();
  const onDraft = vi.fn();
  renderIn(
    locale,
    <ChatInput
      inputRef={createRef<HTMLInputElement>()}
      session={{ ...NO_SESSION, country, ...session }}
      pending={pending}
      isDemo
      replies={replies}
      savedDraft={savedDraft}
      onDraft={onDraft}
      onSend={onSend}
    />,
    country
  );
  const field = screen.getByRole<HTMLInputElement>("textbox");
  const fill = (value: string) => fireEvent.change(field, { target: { value } });
  /** Tecla a tecla: um texto colado de uma vez não mostra o que a máscara faz com ele. */
  const type = (text: string) => [...text].forEach((key) => fill(field.value + key));
  const submit = () => fireEvent.submit(field.form!);
  return { field, fill, type, submit, onSend, onDraft };
}

describe.each(LOCALES)("campo de mensagem (%s)", (locale) => {
  const limit = locale === "en" ? "1,000" : "1.000";
  const { composer, errors } = MESSAGES[locale];

  it("um texto longo demais fica inteiro no campo, explicado, e não é enviado pela metade", () => {
    const { field, fill, submit, onSend } = setup(locale);
    fill("x".repeat(1001));
    submit();

    expect(field.value).toHaveLength(1001);
    expect(field).toBeInvalid();
    expect(screen.getByRole("alert")).toHaveTextContent(limit);
    expect(onSend).not.toHaveBeenCalled();
  });

  it("no limite exato, envia", () => {
    const { fill, submit, onSend } = setup(locale);
    fill("x".repeat(1000));
    submit();
    expect(onSend).toHaveBeenCalledWith("x".repeat(1000));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("volta com o rascunho, avisa a cada mudança e o limpa ao enviar", () => {
    const { field, fill, submit, onDraft } = setup(locale, SIGNED_IN, { savedDraft: "quero" });
    expect(field).toHaveValue("quero");
    fill("quero 10 mil");
    expect(onDraft).toHaveBeenLastCalledWith("quero 10 mil");
    submit();
    expect(onDraft).toHaveBeenLastCalledWith("");
    expect(field).toHaveAccessibleName(composer.label);
  });

  it("a pergunta do documento tem o nome dele à vista, a ajuda e o aviso", () => {
    const { field } = setup(locale, ASKS_CPF);
    expect(screen.getByText(composer.field.cpf)).toBeVisible();
    // O campo também aceita uma mensagem qualquer, e quem ouve a tela sabe disso.
    expect(field).toHaveAccessibleName(`${composer.field.cpf} ${composer.label}`);
    expect(field).toHaveAccessibleDescription(`${composer.hint.cpf} ${composer.notice}`);
    expect(field).not.toHaveAttribute("placeholder");
    cleanup();

    // Antes da primeira resposta a tela supõe um CPF, que nos Estados Unidos é o ID do cliente.
    for (const session of [ASKS_ID, ASKS_CPF]) {
      const { field: american, type } = setup(locale, session, { country: "US" });
      const us = US_MESSAGES[locale].composer!;
      expect(american).toHaveAccessibleName(`${composer.field.customer_id} ${composer.label}`);
      expect(american).toHaveAccessibleDescription(`${us.hint!.cpf} ${us.notice}`);
      type("48271936");
      expect(american).toHaveValue("AG-4827-1936");
      cleanup();
    }
  });

  it("quem entrou não vê mais o aviso, e a ajuda é a da pergunta em aberto", () => {
    const { field } = setup(locale, { ...SIGNED_IN, state: "interview_employment", expects: "employment" });
    expect(field).toHaveAccessibleDescription(composer.hint.employment);
    expect(screen.queryByText(composer.notice)).toBeNull();
  });

  it("a ajuda da data segue a ordem em que ela foi perguntada, em qualquer idioma", () => {
    const question = { state: "collecting_birthdate", expects: "date" } as const;
    const { field } = setup(locale, { ...question, date_order: "mdy" }, { country: "US" });
    expect(field).toHaveAttribute("placeholder", composer.placeholder.date_mdy);
    expect(field).toHaveAccessibleDescription(expect.stringContaining(composer.hint.date_mdy));
    cleanup();
    expect(setup(locale, question).field).toHaveAttribute("placeholder", composer.placeholder.date);
  });

  describe("um número de Social Security não sai do navegador", () => {
    const NUMBERS = ["000-12-3456", "000123456", "000 12 3456", "000.12.3456"];

    it.each(NUMBERS)("%s no campo do ID, digitado ou colado", (number) => {
      for (const how of ["type", "fill"] as const) {
        const { field, onSend, onDraft, submit, ...write } = setup(locale, ASKS_ID, { country: "US" });
        write[how](number);
        submit();
        expect(onSend).not.toHaveBeenCalled();
        expect(field).toHaveValue("");
        expect(onDraft).toHaveBeenLastCalledWith("");
        expect(field).toBeInvalid();
        const alert = screen.getByRole("alert");
        expect(alert).toHaveTextContent(`${errors.ssn_not_sent} ${US_MESSAGES[locale].errors!.ssn_next}`);
        // O aviso sai quando a pessoa volta a escrever, e o ID dela segue normalmente.
        write.type("AG-4827-1936");
        expect(screen.queryByRole("alert")).toBeNull();
        submit();
        expect(onSend).toHaveBeenCalledExactlyOnceWith("AG-4827-1936");
        cleanup();
      }
    });

    it.each<[string, Partial<SessionView>, Country]>([
      ["CPF", ASKS_CPF, "BR"],
      ["data", { state: "signup_birthdate", expects: "date", date_order: "mdy" }, "US"],
      ["data brasileira", { state: "signup_birthdate", expects: "date" }, "BR"],
      ["CEP", { state: "signup_cep", expects: "cep" }, "BR"],
    ])("nem quando a máscara do campo (%s) desfaz a forma dele", (_field, session, country) => {
      const { field, type, submit, onSend } = setup(locale, session, { country });
      type("000-12-3456");
      submit();
      expect(onSend).not.toHaveBeenCalled();
      expect(field).toHaveValue("");
    });

    it("no meio de uma frase, e quem já entrou não é mandado entrar", () => {
      const { fill, submit, onSend } = setup(locale, SIGNED_IN, { country: "US" });
      fill("my ssn is 000-12-3456");
      submit();
      expect(onSend).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent(new RegExp(`${errors.ssn_not_sent}$`));
    });

    it("com uma resposta a caminho ele também sai do campo, e a explicação é trazida para a tela", () => {
      const reveal = vi.spyOn(Element.prototype, "scrollIntoView");
      const { field, type, submit, onSend } = setup(locale, ASKS_ID, { country: "US", pending: true });
      type("AG-4827-1936");
      submit();
      expect(field).toHaveValue("AG-4827-1936");
      fireEvent.change(field, { target: { value: "" } });
      type("000-12-3456");
      submit();
      expect(field).toHaveValue("");
      expect(onSend).not.toHaveBeenCalled();
      expect(reveal.mock.contexts).toContain(screen.getByRole("alert"));
      reveal.mockRestore();
    });

    it("o que só parece um segue: a renda, o CPF e o CPF incompleto", () => {
      for (const [session, country, text] of [
        [SIGNED_IN, "US", "I get social security, $1850 a month"],
        [ASKS_ID, "US", "529.982.247-25"],
        [ASKS_CPF, "BR", "000.123.456"],
      ] as const) {
        const { type, submit, onSend } = setup(locale, session, { country });
        type(text);
        submit();
        expect(onSend).toHaveBeenCalledExactlyOnceWith(text);
        cleanup();
      }
    });
  });
});
