import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { saveJson } from "@/lib/download";
import { accountApi } from "@/services/people.service";
import { snapshot, supportCase } from "@/test/builders";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import type { AccountKind, Locale } from "@/types/api";
import { YourData } from "./YourData";

vi.mock("@/lib/download");

beforeEach(() => {
  vi.spyOn(accountApi, "exportData").mockResolvedValue({ profile: {} });
  vi.spyOn(accountApi, "deleteData").mockResolvedValue();
  vi.spyOn(accountApi, "listSupportCases").mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function setup(locale: Locale, account: AccountKind | null = "sandbox") {
  const onReset = vi.fn();
  const onDeleted = vi.fn(async () => {});
  const session = snapshot({ authenticated: true, user_name: "Maria", account });
  const { container } = renderIn(
    locale,
    <YourData session={session} pending={false} onReset={onReset} onDeleted={onDeleted} />
  );
  const copy = MESSAGES[locale].my_data;
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  return { container, onReset, onDeleted, copy, click };
}

describe.each(LOCALES)("seus dados (%s)", (locale) => {
  it("sem saber de quem é a conta, não promete uma cópia particular", () => {
    expect(setup(locale, null).container).toBeEmptyDOMElement();
  });

  it("diz de quem é a cópia, e uma conta de teste não tem o que reiniciar", () => {
    const { copy, onReset, click } = setup(locale);
    expect(screen.getByText(/Maria/)).toBeInTheDocument();
    click(copy.reset);
    expect(onReset).toHaveBeenCalled();
    cleanup();

    setup(locale, "signup");
    expect(screen.queryByText(/Maria/)).toBeNull();
    expect(screen.queryByRole("button", { name: copy.reset })).toBeNull();
  });

  it("mostra os atendimentos em uma linha, com o número do mais recente", async () => {
    const lost = supportCase({ protocol: "AT-2026-0002", closed_at: "2026-12-30T13:00:00Z" });
    vi.mocked(accountApi.listSupportCases).mockResolvedValueOnce([
      lost,
      supportCase({ protocol: "AT-2026-0001", kind: "handoff" }),
    ]);
    const { copy } = setup(locale);
    const line = (await screen.findByText("AT-2026-0002")).closest("p")!;
    expect(line).toHaveTextContent(/^2 /);
    expect(line).toHaveTextContent(`${copy.case_kind.security} AT-2026-0002, ${copy.case_status.closed}.`);
    expect(screen.queryByText("AT-2026-0001")).toBeNull();
  });

  it("sem atendimentos, ou sem conseguir perguntar, o painel não diz nada sobre eles", async () => {
    vi.mocked(accountApi.listSupportCases).mockRejectedValueOnce(new HttpError("http", 503));
    const { container, copy } = setup(locale);
    await vi.waitFor(() => expect(accountApi.listSupportCases).toHaveBeenCalled());
    expect(container).not.toHaveTextContent(copy.case_kind.security);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("entrega o arquivo com o que o servidor mandou", async () => {
    const { copy, click } = setup(locale);
    click(copy.download);
    await vi.waitFor(() =>
      expect(saveJson).toHaveBeenCalledWith({ profile: {} }, copy.file_name)
    );
  });

  it("dados que o servidor não encontrou são ditos em palavras, sem arquivo vazio", async () => {
    vi.mocked(accountApi.exportData).mockResolvedValueOnce(null);
    const { copy, click } = setup(locale);
    click(copy.download);
    expect(await screen.findByRole("alert")).toHaveTextContent(copy.not_found);
    expect(saveJson).not.toHaveBeenCalled();
  });

  it("apagar pergunta antes, com o foco na pergunta, e manter devolve o foco", () => {
    const { copy, click } = setup(locale);
    click(copy.delete);
    expect(screen.getByRole("group", { name: copy.confirm_title })).toHaveFocus();
    expect(accountApi.deleteData).not.toHaveBeenCalled();
    click(copy.keep);
    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.getByRole("button", { name: copy.delete })).toHaveFocus();
  });

  it("dois cliques em apagar apagam uma vez só", async () => {
    let finish!: () => void;
    vi.mocked(accountApi.deleteData).mockReturnValueOnce(new Promise((done) => (finish = done)));
    const { copy, click, onDeleted } = setup(locale);
    click(copy.delete);
    click(copy.confirm);
    click(copy.confirm);
    click(copy.keep);
    finish();
    await vi.waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(accountApi.deleteData).toHaveBeenCalledTimes(1);
  });

  it("depois de confirmar, apaga e avisa quem cuida da conversa", async () => {
    const { copy, click, onDeleted } = setup(locale);
    click(copy.delete);
    click(copy.confirm);
    await vi.waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(accountApi.deleteData).toHaveBeenCalledWith("S1", { locale });
  });

  it("se apagar falhar, diz isso e não encerra nada", async () => {
    vi.mocked(accountApi.deleteData).mockRejectedValueOnce(new HttpError("http", 503));
    const { copy, click, onDeleted } = setup(locale);
    click(copy.delete);
    click(copy.confirm);
    expect(await screen.findByRole("alert")).toHaveTextContent(MESSAGES[locale].errors.starting);
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
