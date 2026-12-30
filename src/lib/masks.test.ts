import { describe, expect, it } from "vitest";
import { maskCEP, maskCPF, maskDate, maskWhileTyping, type MaskKind } from "./masks";

/** Digita tecla a tecla, como no campo real: é assim que a máscara antiga quebrava. */
function type(kind: MaskKind, text: string, initial = ""): string {
  return [...text].reduce(
    (value, key) => maskWhileTyping(kind, value + key, value, true),
    initial
  );
}

const pad = (value: number, size = 2) => String(value).padStart(size, "0");

describe("maskCPF", () => {
  it.each([
    ["529", "529"],
    ["529982", "529.982"],
    ["529982247", "529.982.247"],
    ["52998224725", "529.982.247-25"],
    ["52998224725999", "529.982.247-25"],
    ["529.982.247-25", "529.982.247-25"],
    ["abc529def982", "529.982"],
  ])("%s vira %s", (raw, masked) => {
    expect(maskCPF(raw)).toBe(masked);
  });
});

describe("maskCEP", () => {
  it.each([
    ["01310", "01310"],
    ["01310100", "01310-100"],
    ["01310-100", "01310-100"],
  ])("%s vira %s", (raw, masked) => {
    expect(maskCEP(raw)).toBe(masked);
  });
});

describe("maskDate em um valor inteiro (colado)", () => {
  it.each([
    ["15", "15"],
    ["1505", "15/05"],
    ["15051990", "15/05/1990"],
    ["15/05/1990", "15/05/1990"],
    ["15/5/1990", "15/05/1990"],
    ["1990-05-15", "1990-05-15"],
    ["1990/05/15", "1990/05/15"],
    ["15 de maio de 1990", "15 de maio de 1990"],
    ["May 15, 1990", "May 15, 1990"],
  ])("%s vira %s", (raw, masked) => {
    expect(maskDate(raw)).toBe(masked);
  });
});

describe("data digitada tecla a tecla", () => {
  // As entradas exatas que os críticos viram virar uma data inválida e bloquear o cliente.
  it.each([
    ["5/3/1990", "05/03/1990"],
    ["15/5/1990", "15/05/1990"],
    ["1/2/1990", "01/02/1990"],
    ["5/15/1990", "05/15/1990"],
    ["1990-05-15", "1990-05-15"],
    ["2005-03-01", "2005-03-01"],
    ["5-3-90", "05-03-90"],
    ["15.05.1990", "15.05.1990"],
    ["15/05/1990", "15/05/1990"],
    ["15051990", "15/05/1990"],
    ["15 de maio de 1990", "15 de maio de 1990"],
    ["15 May 1990", "15 May 1990"],
    ["criar conta", "criar conta"],
  ])("%s termina como %s", (typed, expected) => {
    expect(type("date", typed)).toBe(expected);
  });

  it("nenhuma data de nascimento plausível muda de valor, em nenhum formato aceito", () => {
    const wrong: string[] = [];
    for (let year = 1901; year <= 2015; year++) {
      for (let month = 1; month <= 12; month++) {
        for (const day of [1, 2, 9, 10, 12, 13, 19, 20, 21, 28]) {
          const iso = `${year}-${pad(month)}-${pad(day)}`;
          const brazilian = `${pad(day)}/${pad(month)}/${year}`;
          const cases: [string, string][] = [
            [`${pad(day)}${pad(month)}${year}`, brazilian],
            [`${day}/${month}/${year}`, brazilian],
            [brazilian, brazilian],
            [`${day}-${month}-${year}`, brazilian.replaceAll("/", "-")],
            [iso, iso],
          ];
          for (const [typed, expected] of cases) {
            const shown = type("date", typed);
            if (shown !== expected) wrong.push(`${typed} -> ${shown}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe("CPF e CEP digitados tecla a tecla", () => {
  it.each<[MaskKind, string, string]>([
    ["cpf", "52998224725", "529.982.247-25"],
    ["cpf", "529.982.247-25", "529.982.247-25"],
    ["cpf", "529 982 247 25", "529 982 247 25"],
    ["cpf", "529.982.247-25 15/05/1990", "529.982.247-25 15/05/1990"],
    ["cpf", "52998224725 15/05/1990", "529.982.247-25 15/05/1990"],
    ["cpf", "1500 reais", "1500 reais"],
    ["cpf", "criar conta", "criar conta"],
    ["cpf", "gera um pra mim", "gera um pra mim"],
    ["cep", "01310100", "01310-100"],
    ["cep", "01310-100", "01310-100"],
    ["cep", "skip", "skip"],
  ])("%s: %s termina como %s", (kind, typed, expected) => {
    expect(type(kind, typed)).toBe(expected);
  });
});

describe("correções no meio do texto", () => {
  it("apagar nunca reformata, então dá para apagar também um separador", () => {
    let value = "15/05/1990";
    while (value) {
      const shorter = value.slice(0, -1);
      expect(maskWhileTyping("date", shorter, value, true)).toBe(shorter);
      value = shorter;
    }
  });

  it("com o cursor no meio, o texto fica como o cliente deixou", () => {
    expect(maskWhileTyping("cpf", "529.972.247-25", "529.92.247-25", false)).toBe(
      "529.972.247-25"
    );
  });

  it("depois de apagar, continuar digitando no fim volta a mascarar", () => {
    expect(type("date", "1990", "15/05")).toBe("15/05/1990");
  });
});
