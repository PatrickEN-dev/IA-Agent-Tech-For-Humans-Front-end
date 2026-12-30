/**
 * Máscaras do campo de mensagem.
 *
 * A regra que manda em todas: o que o cliente digitou não se perde. A máscara antiga jogava
 * fora os separadores e reagrupava os dígitos, então "5/3/1990" virava "53/19/90" e três
 * tentativas bloqueavam o atendimento. Aqui um separador digitado vale como separador, e um
 * texto que não parece com o formato esperado passa intacto.
 */

export type MaskKind = "cpf" | "date" | "cep";

const onlyDigits = (value: string) => value.replace(/\D/g, "");

/** 000.000.000-00, progressiva. */
export function maskCPF(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/** 00000-000, progressiva. */
export function maskCEP(value: string): string {
  const digits = onlyDigits(value).slice(0, 8);
  return digits.length <= 5 ? digits : `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

/** Dois grupos de dois dígitos que podem ser dia e mês, em qualquer ordem. */
function isDayAndMonth(first: string, second: string): boolean {
  const [low, high] = [Number(first), Number(second)].sort((a, b) => a - b);
  return low <= 12 && high <= 31;
}

const DATE_SEPARATOR = /[/.-]/;

/**
 * Data, progressiva: "15051990" vira "15/05/1990", "5/3/1990" vira "05/03/1990" e
 * "1990-05-15" fica como está.
 *
 * O caso difícil é o ano na frente, digitado tecla a tecla: em "199" a máscara já pôs uma
 * barra ("19/9") antes de haver como saber que era um ano. Por isso ela desfaz a própria
 * barra assim que o texto deixa de poder ser dia e mês, ou que um traço vem logo depois.
 */
export function maskDate(value: string): string {
  if (!/^[\d/.-]*$/.test(value)) return value;

  const splitYear = value.match(/^(19|20)\/(\d{2})(-.*)?$/);
  if (splitYear) {
    const [, century, decade, rest = ""] = splitYear;
    if (rest || !isDayAndMonth(century, decade)) return `${century}${decade}${rest}`;
  }

  if (/^\d{4}[/.-]/.test(value)) return value;

  if (/^\d*$/.test(value)) {
    const [day, month, year] = [value.slice(0, 2), value.slice(2, 4), value.slice(4, 8)];
    if (month.length === 2 && !isDayAndMonth(day, month)) return value;
    return [day, month, year].filter(Boolean).join("/");
  }

  const separator = value.match(DATE_SEPARATOR)![0];
  const groups = value.split(DATE_SEPARATOR);
  const current = groups.pop()!;
  if (groups.length > 2 || groups.some((group) => group.length > 2)) return value;

  const finished = groups.map((group) => (/^[1-9]$/.test(group) ? `0${group}` : group));
  const typing =
    finished.length === 1 && current.length > 2
      ? [current.slice(0, 2), current.slice(2, 6)]
      : [current.slice(0, 4)];
  return [...finished, ...typing].join(separator);
}

const MASKS: Record<MaskKind, { apply: (value: string) => string; allowed: RegExp }> = {
  cpf: { apply: maskCPF, allowed: /^[\d.-]*$/ },
  cep: { apply: maskCEP, allowed: /^[\d.-]*$/ },
  date: { apply: maskDate, allowed: /^[\d/.-]*$/ },
};

/**
 * O que o campo deve mostrar depois de uma tecla.
 *
 * Só mexe no texto quando o cliente está acrescentando no fim. Ao apagar, ou ao corrigir um
 * dígito no meio, reformatar faria o cursor pular e o próximo dígito entrar no lugar errado.
 */
export function maskWhileTyping(
  kind: MaskKind,
  next: string,
  previous: string,
  caretAtEnd: boolean
): string {
  if (!caretAtEnd || next.length <= previous.length) return next;
  const { apply, allowed } = MASKS[kind];

  if (!allowed.test(next)) {
    // "1500 reais" no campo de CPF: os pontos eram da máscara, não do cliente.
    const digits = onlyDigits(previous);
    const maskMadeIt = kind === "cpf" && digits.length < 11 && previous === maskCPF(digits);
    return maskMadeIt && next.startsWith(previous) ? digits + next.slice(previous.length) : next;
  }

  const masked = apply(next);
  // O separador que o cliente digitou no lugar certo fica: "529." não volta a ser "529".
  return /[.-]$/.test(next) && next.slice(0, -1) === masked ? next : masked;
}
