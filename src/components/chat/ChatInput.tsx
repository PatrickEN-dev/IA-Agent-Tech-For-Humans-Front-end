"use client";

import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
  type RefObject,
} from "react";
import { ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { LiveLimit } from "@/components/credit/LiveLimit";
import { promptFor, type PromptKey } from "@/lib/conversation/expectations";
import type { SessionView } from "@/lib/conversation/state";
import { useCountry } from "@/lib/country/CountryProvider";
import { mustNotSend } from "@/lib/country/ssn";
import { COUNTRIES } from "@/lib/country/table";
import { maskWhileTyping, type MaskKind } from "@/lib/masks";
import { cn } from "@/lib/utils";
import type { Expects } from "@/types/api";

// Abaixo do MAX_MESSAGE_LENGTH do back-end (2000). Não vira `maxLength` no campo: o navegador
// cortaria o fim de um texto colado sem dizer nada, e o cliente enviaria só metade do que quis dizer.
const MAX_MESSAGE_LENGTH = 1000;

const MASKED: Partial<Record<Expects, MaskKind>> = {
  cpf: "cpf",
  customer_id: "customer_id",
  date: "date",
  cep: "cep",
};

/**
 * Só o que é respondido apenas com números. O teclado numérico do iPhone não tem letras, e nos
 * campos de CPF, CEP e valor o cliente também pode escrever "criar conta", "pular" ou "10 mil".
 */
const DIGITS_ONLY: readonly Expects[] = ["date", "integer"];

/** O campo mostra só o formato deles: o nome do documento vai para quem ouve a tela. */
const DOCUMENTS = ["cpf", "customer_id", "signup_cpf"] as const satisfies readonly PromptKey[];

const PROMPTS_WITH_HINT = [
  ...DOCUMENTS,
  "date",
  "date_mdy",
  "limit",
  "income",
  "expenses",
  "employment",
  "currency",
  "currency_to",
  "signup_cep",
  "state",
] as const satisfies readonly PromptKey[];

function isDocument(prompt: PromptKey): prompt is (typeof DOCUMENTS)[number] {
  return DOCUMENTS.some((known) => known === prompt);
}

const neverChanges = () => () => {};

interface ChatInputProps {
  inputRef: RefObject<HTMLInputElement | null>;
  session: SessionView;
  /** Uma resposta está a caminho: dá para escrever, mas ainda não para enviar. */
  pending: boolean;
  /** A primeira tela convida a escrever qualquer coisa, antes de pedir um documento. */
  atTheDoor: boolean;
  /** No ambiente de demonstração, um aviso pede para não usar um documento real até alguém entrar. */
  isDemo: boolean;
  /** O limite de agora, para a barra que responde enquanto se digita. */
  limitToday: number | null;
  /** O que já estava escrito antes de a tela ser remontada, e quem guarda o que se escreve. */
  savedDraft: string;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
}

export function ChatInput({
  inputRef,
  session,
  pending,
  atTheDoor,
  isDemo,
  limitToday,
  savedDraft,
  onDraft,
  onSend,
}: ChatInputProps) {
  const t = useTranslations("composer");
  const tErrors = useTranslations("errors");
  const country = useCountry();
  const id = useId();
  const [value, setValue] = useState(savedDraft);
  /** O que saiu dos dedos, sem a máscara: ela reagrupa 000-12-3456 e apaga o sinal do que aquilo é. */
  const typed = useRef(savedDraft);
  const [refused, setRefused] = useState(false);
  const tooLong = value.length > MAX_MESSAGE_LENGTH;

  // Antes da primeira resposta a tela supõe a pergunta do documento, que cada país faz com outro nome.
  const { document } = COUNTRIES[country];
  const expects = session.expects === "cpf" ? document : session.expects;
  const asked = promptFor(session.state, expects, session.date_order);
  const prompt = atTheDoor ? "free_text" : asked;
  const hint = PROMPTS_WITH_HINT.find((known) => known === prompt);
  const mask = expects && !atTheDoor ? MASKED[expects] : undefined;

  const write = (text: string) => {
    setValue(text);
    onDraft(text);
    setRefused(false);
  };

  const change = (next: string, caretAtEnd: boolean) => {
    typed.current = next.startsWith(value) ? typed.current + next.slice(value.length) : next;
    write(mask ? maskWhileTyping(mask, next, value, caretAtEnd) : next);
  };

  // A tela sai pronta do servidor, e em um 4G lento o app leva uns dois segundos para assumir. Nesse
  // tempo o Enter enviaria o formulário do jeito antigo, com o CPF digitado no endereço da página. Com o
  // botão desativado o navegador não envia nada, e o que já foi escrito continua no campo.
  const isAppReady = useSyncExternalStore(neverChanges, () => true, () => false);
  const keepTyped = useEffectEvent(() => {
    const early = inputRef.current?.value;
    if (early && early !== value) change(early, true);
  });
  useLayoutEffect(() => keepTyped(), []);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value: next, selectionStart } = event.target;
    change(next, selectionStart === next.length);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (tooLong || !value.trim()) return;
    // Antes de olhar a espera: um número desses não fica no campo nem até a próxima resposta.
    const isSsn = [value, typed.current].some((text) =>
      mustNotSend(text, country, expects === "customer_id")
    );
    if (pending && !isSsn) return;
    if (!isSsn) onSend(value);
    typed.current = "";
    write("");
    setRefused(isSsn);
    inputRef.current?.focus();
  };

  // No celular a tela inicial é uma página, e a explicação nasceria abaixo da borda dela.
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (refused) errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [refused]);

  const ids = (...parts: (string | false | null | undefined)[]) =>
    parts.filter(Boolean).map((part) => `${id}-${part}`).join(" ") || undefined;
  const label = isDocument(prompt) ? t(`field.${document}`) : null;
  const error = tooLong
    ? t("too_long", { max: MAX_MESSAGE_LENGTH })
    : refused &&
      // Quem já entrou não precisa de um caminho para entrar.
      [tErrors("ssn_not_sent"), !session.authenticated && tErrors("ssn_next")]
        .filter(Boolean)
        .join(" ");
  const notice = isDemo && !session.authenticated ? t("notice") : null;

  const isEmpty = !value.trim();

  return (
    <div>
      {/* O campo é o mesmo a conversa inteira, e nele cabe qualquer mensagem: o nome dele diz as duas coisas. */}
      <span id={`${id}-name`} hidden>
        {t("label")}
      </span>
      {label && (
        <span id={`${id}-label`} hidden>
          {label}
        </span>
      )}
      <LiveLimit text={value} session={session} limitToday={limitToday} />
      <form
        onSubmit={handleSubmit}
        className={cn(
          "flex items-center rounded-[1.625rem] border bg-page py-[3px] pl-5 pr-[3px]",
          error
            ? "border-fail outline outline-1 outline-fail"
            : "border-control focus-within:border-pen focus-within:outline focus-within:outline-1 focus-within:outline-pen"
        )}
      >
        <input
          ref={inputRef}
          name="message"
          type="text"
          value={value}
          onChange={handleChange}
          placeholder={t(`placeholder.${prompt}`)}
          inputMode={expects && !atTheDoor && DIGITS_ONLY.includes(expects) ? "numeric" : "text"}
          enterKeyHint="send"
          autoComplete="off"
          aria-labelledby={ids(label && "label", "name")}
          aria-describedby={ids((error || hint || notice) && "note")}
          aria-invalid={Boolean(error)}
          className={cn(
            "h-11 min-w-0 flex-1 text-ellipsis bg-transparent text-base text-ink placeholder:text-ink-2 placeholder:opacity-100 focus-visible:outline-none",
            mask && "tabular-nums"
          )}
        />
        <button
          type="submit"
          aria-label={t("send")}
          disabled={!isAppReady}
          aria-disabled={pending || tooLong || isEmpty}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-action text-action-ink transition-opacity disabled:opacity-35 aria-disabled:cursor-default aria-disabled:opacity-35 forced-colors:border"
        >
          <ArrowUp size={22} aria-hidden="true" />
        </button>
      </form>
      {error ? (
        <p
          ref={errorRef}
          id={`${id}-note`}
          role="alert"
          className="scroll-mb-4 px-2 pt-2 text-sm font-semibold text-fail"
        >
          {error}
        </p>
      ) : (
        (hint || notice) && (
          // Com o teclado do celular aberto, a altura é da conversa.
          <p id={`${id}-note`} className="px-2 pt-2 text-center text-note text-ink-2 short:sr-only">
            {hint ? t(`hint.${hint}`) : notice}
          </p>
        )
      )}
    </div>
  );
}
