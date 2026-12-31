import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LOCALES, MESSAGES, renderIn } from "@/test/render";
import { ConnectionBadge } from "./ConnectionBadge";

afterEach(cleanup);

describe.each(LOCALES)("sinal da conexão (%s)", (locale) => {
  const copy = MESSAGES[locale].connection;
  const draw = (connection: "connecting" | "online" | "offline") => {
    const { container } = renderIn(locale, <ConnectionBadge connection={connection} compact />);
    return container.querySelector("svg")?.innerHTML;
  };

  it("cada estado com algo a dizer tem um desenho próprio, e não só outra cor", () => {
    const [connecting, offline] = [draw("connecting"), draw("offline")];
    expect(connecting).toBeTruthy();
    expect(offline).toBeTruthy();
    expect(offline).not.toBe(connecting);
    expect(screen.getByText(copy.offline)).toBeInTheDocument();
  });

  it("na barra, tudo certo só se ouve", () => {
    expect(draw("online")).toBeUndefined();
    expect(screen.getByText(copy.online).closest(".sr-only")).not.toBeNull();
  });
});
