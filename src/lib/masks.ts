/**
 * Máscaras do campo de mensagem.
 *
 * A regra que manda em todas: o que o cliente digitou não se perde. A máscara antiga jogava
 * fora os separadores e reagrupava os dígitos, então "5/3/1990" virava "53/19/90" e três
 * tentativas bloqueavam o atendimento. Aqui um separador digitado vale como separador, e um
 * texto que não parece com o formato esperado passa intacto.
 */

export type MaskKind = "cpf" | "customer_id" | "date" | "cep";

const onlyDigits = (value: string) => value.replace(/\D/g, "");

/** 000.000.000-00, progressiva. */
export function maskCPF(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/**
 * AG-0000-0000, progressiva, com ou sem as letras digitadas.
 *
 * O nono dígito fica na tela, ao contrário do que o CPF faz com o décimo segundo: nove dígitos são o
 * sinal de um número de Social Security, e engoli-lo faria dele um ID qualquer (ver country/ssn.ts).
 */
export function maskCustomerId(value: string): string {
  const digits = onlyDigits(value);
  if (!digits) return "";
  return `AG-${[digits.slice(0, 4), digits.slice(4)].filter(Boolean).join("-")}`;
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
 * Um ano que a máscara partiu ao meio ("2005" virou "20/05"). O que vem depois denuncia: outro
 * separador que não a barra ("20/05-"), ou uma terceira barra ("20/05/03/"), que nenhuma data tem.
 */
const SPLIT_YEAR = /^(19|20)\/(\d{2})([.-].*|\/\d{1,2}\/.*)?$/;

/**
 * Data, progressiva: "15051990" vira "15/05/1990", "5/3/1990" vira "05/03/1990" e
 * "1990-05-15" fica como está.
 *
 * O caso difícil é o ano na frente, digitado tecla a tecla: em "199" a máscara já pôs uma
 * barra ("19/9") antes de haver como saber que era um ano. Por isso ela desfaz a própria
 * barra assim que o texto deixa de poder ser dia e mês.
 *
 * Dígito a mais também fica: cortar "15/05/19900" inventaria uma data que ninguém escreveu.
 */
export function maskDate(value: string): string {
  if (!/^[\d/.-]*$/.test(value)) return value;

  const splitYear = value.match(SPLIT_YEAR);
  if (splitYear) {
    const [, century, decade, rest = ""] = splitYear;
    if (rest || !isDayAndMonth(century, decade)) return `${century}${decade}${rest}`;
  }

  if (/^\d{4}[/.-]/.test(value)) return value;

  if (/^\d*$/.test(value)) {
    const [day, month, year] = [value.slice(0, 2), value.slice(2, 4), value.slice(4)];
    if (year.length > 4 || (month.length === 2 && !isDayAndMonth(day, month))) return value;
    return [day, month, year].filter(Boolean).join("/");
  }

  const separator = value.match(DATE_SEPARATOR)![0];
  const groups = value.split(DATE_SEPARATOR);
  const current = groups.pop()!;
  const tooLong = current.length > (groups.length === 1 ? 6 : 4);
  if (tooLong || groups.length > 2 || groups.some((group) => group.length > 2)) return value;

  const finished = groups.map((group) => (/^[1-9]$/.test(group) ? `0${group}` : group));
  const typing =
    finished.length === 1 && current.length > 2
      ? [current.slice(0, 2), current.slice(2)]
      : [current];
  return [...finished, ...typing].join(separator);
}

interface Mask {
  apply: (value: string) => string;
  /** O texto tem o formato que a máscara conhece? Se não tem, ela não mexe nele. */
  fits: (value: string) => boolean;
}

/** Formato só de dígitos agrupados: cada separador precisa vir depois da quantidade certa deles. */
function groupedDigits(length: number, gaps: number[], apply: Mask["apply"]): Mask {
  const fits = (value: string) => {
    let digits = 0;
    for (const char of value) {
      if (/\d/.test(char)) digits += 1;
      else if (!/[.-]/.test(char) || !gaps.includes(digits)) return false;
    }
    return digits <= length;
  };
  return { apply, fits };
}

const MASKS: Record<MaskKind, Mask> = {
  cpf: groupedDigits(11, [3, 6, 9], maskCPF),
  // Um separador fora do lugar (000-12) desfaz a máscara, e o que foi digitado aparece como foi.
  customer_id: {
    apply: maskCustomerId,
    fits: (value) => /^\s*(?:ag[- ]?)?(?:\d{1,4}|\d{4}[- ]?\d{0,5})$/i.test(value),
  },
  cep: groupedDigits(8, [2, 5], maskCEP),
  date: { apply: maskDate, fits: (value) => /^[\d/.-]*$/.test(value) },
};

/** Um CPF ou CEP completo não aceita mais dígitos: a tecla a mais foi um toque sem querer. */
const COMPLETE: Partial<Record<MaskKind, RegExp>> = {
  cpf: /^\d{3}\.\d{3}\.\d{3}-\d{2}$/,
  cep: /^\d{5}-\d{3}$/,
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
  const { apply, fits } = MASKS[kind];
  const added = next.startsWith(previous) ? next.slice(previous.length) : null;
  const complete = COMPLETE[kind]?.test(previous) ?? false;

  if (complete && added && /^\d$/.test(added)) return previous;

  if (!fits(next)) {
    // "1500 reais" ou "10.000" no campo de CPF: os pontos que já estavam lá eram da máscara, e
    // não do cliente. Com eles, "10.000" seria lido como "100.00".
    const digits = onlyDigits(previous);
    const maskMadeIt = kind !== "date" && !complete && previous === apply(digits);
    return maskMadeIt && added ? digits + added : next;
  }

  const masked = apply(next);
  // O separador que o cliente digitou no lugar certo fica: "529." não volta a ser "529".
  return /[.-]$/.test(next) && next.slice(0, -1) === masked ? next : masked;
}
