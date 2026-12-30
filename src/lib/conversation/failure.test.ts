import { describe, expect, it } from "vitest";
import { HttpError, type HttpErrorKind } from "@/lib/http";
import { REAL } from "@/test/realAnswers";
import { describeFailure, isUnreachable, wasRefused } from "./failure";

describe("describeFailure", () => {
  it.each<[HttpErrorKind, number | null, string, boolean]>([
    ["network", null, "network", true],
    ["timeout", null, "timeout", true],
    ["http", 502, "starting", true],
    ["http", 503, "starting", true],
    ["http", 504, "starting", true],
    ["http", 500, "unavailable", false],
    ["http", 413, "too_long", false],
    ["http", 422, "not_understood", false],
    ["http", 429, "rate_limited", false],
    ["http", 401, "session_ended", false],
    ["http", 418, "unexpected", false],
    ["invalid_response", 200, "unexpected", false],
  ])("%s %s vira %s", (kind, status, reason, unreachable) => {
    const failure = describeFailure(new HttpError(kind, status));
    expect(failure.reason).toBe(reason);
    expect(isUnreachable(failure)).toBe(unreachable);
  });

  it.each<[HttpErrorKind, number | null, unknown, boolean]>([
    ["http", 413, undefined, true],
    ["http", 422, undefined, true],
    ["http", 429, undefined, true],
    ["http", 409, "Esse caso já foi decidido.", true],
    // Nestes o pedido pode ter sido executado: a tela não afirma que não foi.
    ["timeout", null, undefined, false],
    ["network", null, undefined, false],
    ["http", 500, "erro interno", false],
    ["http", 500, { code: "internal_error", message: "Falhou por aqui." }, false],
    ["http", 503, { code: "busy", message: "Volte em instantes." }, false],
    ["http", 504, undefined, false],
    ["invalid_response", 200, undefined, false],
  ])("%s %s: foi recusado com certeza? %s %s", (kind, status, detail, refused) => {
    expect(wasRefused(describeFailure(new HttpError(kind, status, detail)))).toBe(refused);
  });

  it("mostra a explicação de negócio do servidor, seja texto ou objeto", () => {
    const text = new HttpError("http", 409, "Esse caso já foi decidido.");
    const object = new HttpError("http", 409, { message: "Esse caso já foi decidido." });
    expect(describeFailure(text).detail).toBe("Esse caso já foi decidido.");
    expect(describeFailure(object).detail).toBe("Esse caso já foi decidido.");
  });

  it("uma regra de negócio com código explica mais do que a frase geral do status", () => {
    const rule = { code: "review_reason_required", message: "Escreva o motivo da decisão." };
    expect(describeFailure(new HttpError("http", 422, rule)).detail).toBe(rule.message);
    expect(describeFailure(new HttpError("http", 429, "Rate limit")).detail).toBeNull();
  });

  it("um cliente bloqueado não é o mesmo que gente demais pedindo ao mesmo tempo", () => {
    const failureOf = ({ status, body }: (typeof REAL.error)["cpf_locked"]) =>
      describeFailure(new HttpError("http", status, body.detail));
    const { cpf_locked: locked, rate_limited: hurried } = REAL.error;
    expect([locked.status, hurried.status]).toEqual([429, 429]);
    expect(failureOf(locked).reason).toBe("customer_locked");
    expect(describeFailure(new HttpError("http", 429, hurried.body.detail)).reason).toBe("rate_limited");
    // Nada foi feito com o pedido: a tela pode dizer que ele não foi enviado.
    expect(wasRefused(failureOf(locked))).toBe(true);
  });

  it("não mostra ao cliente a lista técnica de um erro de validação", () => {
    const error = new HttpError("http", 422, [{ msg: "String should have at most 10000 characters" }]);
    expect(describeFailure(error).detail).toBeNull();
  });

  // Com `null` a leitura do erro falhava, e a conversa ficava em "Digitando" para sempre.
  it.each([
    [null],
    [""],
    [5],
    [true],
    [[null]],
    [{}],
    [{ code: "x" }],
    [{ code: "x", message: null }],
    [{ code: "x", message: { pt: "Não deu" } }],
    [{ message: ["Não deu"] }],
  ])("um detalhe fora do contrato vale como nenhum: %j", (detail) => {
    for (const status of [404, 409, 422, 500]) {
      expect(describeFailure(new HttpError("http", status, detail)).detail).toBeNull();
    }
  });

  it("guarda quanto esperar quando o servidor diz", () => {
    expect(describeFailure(new HttpError("http", 429, undefined, 12)).retryAfterSeconds).toBe(12);
  });

  it("um erro que não é de rede não vaza a mensagem interna", () => {
    expect(describeFailure(new TypeError("x is undefined"))).toEqual({
      reason: "unexpected",
      detail: null,
      retryAfterSeconds: null,
    });
  });
});
