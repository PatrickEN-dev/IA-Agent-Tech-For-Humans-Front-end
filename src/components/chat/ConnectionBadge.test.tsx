import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import { ConnectionBadge } from "./ConnectionBadge";

afterEach(cleanup);

describe.each(LOCALES)("sinal da conexão (%s)", (locale) => {
  const copy = MESSAGES[locale].connection;

  it("fora do ar tem uma forma própria, e não só outra cor", () => {
    const { container } = renderIn(locale, <ConnectionBadge connection="offline" compact onNavy />);
    expect(container.querySelector("svg")).toBeInTheDocument();
    expect(screen.getByText(copy.offline)).toBeInTheDocument();
  });

  it.each(["online", "connecting"] as const)("%s continua sendo um ponto", (connection) => {
    const { container } = renderIn(locale, <ConnectionBadge connection={connection} compact />);
    expect(container.querySelector("svg")).toBeNull();
    expect(screen.getByText(copy[connection])).toBeInTheDocument();
  });
});
