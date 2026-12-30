import { cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it } from "vitest";
import { useFocusHandover } from "./useFocusHandover";

afterEach(cleanup);

function Retry() {
  const ref = useRef<HTMLDivElement>(null);
  useFocusHandover(ref);
  return (
    <div ref={ref}>
      <button>Tentar novamente</button>
    </div>
  );
}

const Page = ({ failed }: { failed: boolean }) => (
  <main>
    <input aria-label="mensagem" />
    {failed && <Retry />}
  </main>
);

it("o botão que some com o foco o deixa na área em volta, e não no <body>", () => {
  const { rerender } = render(<Page failed />);
  screen.getByRole("button").focus();
  rerender(<Page failed={false} />);
  expect(screen.getByRole("main")).toHaveFocus();
});

it("quem já estava em outro lugar fica onde está", () => {
  const { rerender } = render(<Page failed />);
  screen.getByRole("textbox").focus();
  rerender(<Page failed={false} />);
  expect(screen.getByRole("textbox")).toHaveFocus();
});
