import { cleanup, fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderIn } from "@/test/render";
import { Dialog } from "./Dialog";

/** Quem tinha o foco quando a janela abriu: é a quem o navegador o devolve quando ela fecha. */
let returnsTo: Element | null = null;

beforeEach(() => {
  vi.spyOn(HTMLDialogElement.prototype, "showModal").mockImplementation(function (
    this: HTMLDialogElement
  ) {
    returnsTo = document.activeElement;
    this.open = true;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const TITLE = "Janela";

function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <input />
      <button type="button" data-testid="opener" onClick={() => setOpen(true)} />
      {open && (
        <Dialog title={TITLE} className="" onClose={() => setOpen(false)}>
          {null}
        </Dialog>
      )}
    </>
  );
}

// Como o Safari: `fireEvent.click` também não move o foco.
it("devolve o foco ao botão que abriu, mesmo sem o clique ter dado foco a ele", () => {
  renderIn("pt-BR", <Page />);
  fireEvent.click(screen.getByTestId("opener"));
  expect(returnsTo).toBe(screen.getByTestId("opener"));
});

it("com o foco no campo, ele também volta para o botão, e o teclado do celular não sobe", () => {
  renderIn("pt-BR", <Page />);
  screen.getByRole("textbox").focus();
  fireEvent.click(screen.getByTestId("opener"));
  expect(returnsTo).toBe(screen.getByTestId("opener"));
});
