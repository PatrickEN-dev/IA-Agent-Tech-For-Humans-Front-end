// @vitest-environment node
import { describe, expect, it } from "vitest";
import { maxDuration } from "@/app/api/[...path]/route";
import { visitorAddress } from "./headers";
import { CLIENT_TIMEOUT_MS, UPSTREAM_TIMEOUT_MS } from "./timeouts";

describe("o endereço do visitante", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    [" 203.0.113.7 , 10.0.0.1", "203.0.113.7"],
    ["203.0.113.7:51234", "203.0.113.7"],
    ["2001:db8::1", "2001:db8::1"],
    ["[2001:db8::1]:443", "2001:db8::1"],
    ["[2001:db8::1]", "2001:db8::1"],
    ["fe80::1%eth0", null],
    ["999.1.1.1", null],
    ["desconhecido", null],
    ["", null],
    [", 203.0.113.7", null],
  ])("%j vira %j", (value, expected) => {
    expect(visitorAddress(new Headers({ "X-Vercel-Forwarded-For": value }))).toBe(expected);
  });

  it("X-Real-IP serve quando o outro falta, e X-Forwarded-For nunca", () => {
    expect(visitorAddress(new Headers({ "X-Real-IP": "203.0.113.8" }))).toBe("203.0.113.8");
    expect(visitorAddress(new Headers({ "X-Forwarded-For": "203.0.113.8" }))).toBeNull();
  });
});

it("cada camada espera mais que a de dentro, e todas mais que o servidor leva para acordar", () => {
  const COLD_START_MS = 35_000;
  expect(UPSTREAM_TIMEOUT_MS).toBeGreaterThan(COLD_START_MS);
  expect(maxDuration * 1000).toBeGreaterThan(UPSTREAM_TIMEOUT_MS);
  expect(CLIENT_TIMEOUT_MS).toBeGreaterThan(maxDuration * 1000);
});
