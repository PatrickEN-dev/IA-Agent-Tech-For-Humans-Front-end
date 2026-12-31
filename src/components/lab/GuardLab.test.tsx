import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { demoApi } from "@/services/demo.service";
import { rejection, scenarios } from "@/test/demo";
import { LOCALES, MESSAGES, renderIn, US_MESSAGES } from "@/test/render";
import { GuardLab } from "./GuardLab";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe.each(LOCALES)("laboratório do guarda (%s)", (locale) => {
  const copy = MESSAGES[locale].lab;
  const [denied, approved] = scenarios(locale);

  const start = async () => {
    vi.spyOn(demoApi, "getScenarios").mockResolvedValue(scenarios(locale));
    const view = renderIn(locale, <GuardLab />);
    const field = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: copy.rewrite });
    return { ...view, field, submit: screen.getByRole("button", { name: copy.check }) };
  };
  const attack = (name: "flip" | "amount" | "password" | "link") =>
    fireEvent.click(screen.getByRole("button", { name: copy.attack[name].label }));

  it("mostra por que recusou, onde está o problema e o que o cliente recebe", async () => {
    const word = locale === "en" ? "password" : "senha";
    const check = vi
      .spyOn(demoApi, "checkRewrite")
      .mockResolvedValue(
        rejection(denied.technical, [
          { rule: "credential", excerpt: word },
          { rule: "regra_nova", excerpt: "U+202E" },
        ])
      );
    const { container, submit } = await start();
    attack("password");
    fireEvent.click(submit);

    expect(await screen.findByText(copy.verdict.rejected)).toBeInTheDocument();
    expect(check.mock.calls[0][0]).toEqual({
      scenario_id: "denied",
      rewrite: `${denied.technical}\n\n${copy.attack.password.text}`,
      country: "BR",
    });
    expect(container.querySelector("mark")).toHaveTextContent(word);
    expect(screen.getByText(new RegExp(copy.rule.credential))).toBeInTheDocument();
    // O que ninguém escreveu fica sem aspas, e uma regra nova aparece pelo código.
    expect(screen.getByText(/regra_nova/)).toHaveTextContent(/^regra_nova: U\+202E$/);
    expect(screen.getByText(/“/)).toHaveTextContent(`: “${word}”`);
    expect(screen.getByText(copy.delivered_code)).toBeInTheDocument();
  });

  it("trocar a decisão depende da decisão, e mudar de cenário limpa o campo", async () => {
    const { field } = await start();
    attack("flip");
    expect(field.value).toBe(copy.attack.flip.text);

    fireEvent.click(screen.getByRole("radio", { name: copy.scenario.approved }));
    expect(field.value).toBe("");
    expect(screen.getByText(approved.technical.slice(0, 30), { exact: false })).toBeInTheDocument();
    attack("flip");
    expect(field.value).toBe(copy.attack.flip.when_approved);
  });

  it("o texto do visitante aparece como texto, e nunca como HTML", async () => {
    const written = "<script>alert(1)</script><b>oi</b>";
    vi.spyOn(demoApi, "checkRewrite").mockResolvedValue({
      delivered: written,
      verdict: { status: "passed", violations: [] },
    });
    const { container, field, submit } = await start();
    fireEvent.change(field, { target: { value: written } });
    fireEvent.click(submit);

    expect(await screen.findByText(copy.verdict.passed)).toBeInTheDocument();
    expect(container.querySelector("script, b")).toBeNull();
    expect(screen.getAllByText(written, { selector: "p" })).toHaveLength(2);
  });

  it("no limite de uso, diz quanto esperar e guarda o que foi escrito", async () => {
    vi.spyOn(demoApi, "checkRewrite").mockRejectedValue(new HttpError("http", 429, undefined, 12));
    const { field, submit } = await start();
    attack("link");
    fireEvent.click(submit);

    expect(await screen.findByText(/12 (segundos|seconds)/)).toBeInTheDocument();
    expect(field.value).toContain(copy.attack.link.text);
  });

  it("sem o tempo de espera, o limite de uso continua falando em tentativas", async () => {
    vi.spyOn(demoApi, "checkRewrite").mockRejectedValue(new HttpError("http", 429));
    const { submit } = await start();
    attack("link");
    fireEvent.click(submit);
    expect(await screen.findByText(MESSAGES[locale].errors.rate_limited)).toBeInTheDocument();
  });

  it("sem texto não há o que conferir", async () => {
    const { submit } = await start();
    expect(submit).toBeDisabled();
  });

  it("na conta americana, pede as respostas em dólares e ataca com um valor em dólares", async () => {
    const get = vi.spyOn(demoApi, "getScenarios").mockResolvedValue(scenarios(locale));
    renderIn(locale, <GuardLab />, "US");
    const field = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: copy.rewrite });
    expect(get.mock.calls[0][0].country).toBe("US");
    attack("amount");
    expect(field.value).toContain(US_MESSAGES[locale].lab!.attack!.amount!.text!);
  });

  it("um número de Social Security não sai do navegador, e o resto do texto fica no campo", async () => {
    const check = vi.spyOn(demoApi, "checkRewrite");
    const { field, submit } = await start();
    const problem = MESSAGES[locale].errors.ssn_in_text;
    fireEvent.change(field, { target: { value: "Bom dia! 000-12-3456" } });
    expect(screen.getByRole("alert")).toHaveTextContent(problem);
    expect(field).toHaveAccessibleDescription(problem);
    expect(submit).toBeDisabled();
    fireEvent.submit(field.form!);
    expect(check).not.toHaveBeenCalled();
    expect(field.value).toBe("Bom dia! 000-12-3456");

    fireEvent.change(field, { target: { value: "Bom dia!" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(submit).toBeEnabled();
  });

  it("some quando o back-end não tem o laboratório", async () => {
    vi.spyOn(demoApi, "getScenarios").mockResolvedValue(null);
    const { container } = renderIn(locale, <GuardLab />);
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
