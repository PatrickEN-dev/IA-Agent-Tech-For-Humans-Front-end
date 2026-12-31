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
  type ReactNode,
  type RefObject,
} from "react";
import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { promptFor, type PromptKey } from "@/lib/conversation/expectations";
import type { SessionView } from "@/lib/conversation/state";
import { useCountry } from "@/lib/country/CountryProvider";
import { mustNotSend } from "@/lib/country/ssn";
import { COUNTRIES } from "@/lib/country/table";
import { maskWhileTyping, type MaskKind } from "@/lib/masks";
import { cn } from "@/lib/utils";
import type { Expects } from "@/types/api";
import { STATEMENT_INDENT } from "./StatementEntry";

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

/** O documento tem um nome sempre à vista acima do campo, e por isso não tem texto dentro dele. */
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
  /** Há outra ação principal na tela, e o botão do campo não disputa com ela. */
  quiet?: boolean;
  /** No ambiente de demonstração, um aviso diz que os dados são fictícios até alguém entrar. */
  isDemo: boolean;
  /** As respostas prontas. Ficam na linha do campo quando cabem nela. */
  replies?: ReactNode;
  /** O que já estava escrito antes de a tela ser remontada, e quem guarda o que se escreve. */
  savedDraft: string;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
}

export function ChatInput({
  inputRef,
  session,
  pending,
  quiet,
  isDemo,
  replies,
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
  const prompt = promptFor(session.state, expects, session.date_order);
  const hint = PROMPTS_WITH_HINT.find((known) => known === prompt);
  const mask = expects ? MASKED[expects] : undefined;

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
  const writer = session.authenticated ? session.user_name : null;

  return (
    <div
      className={cn(
        "column pb-7 pt-4 [container-type:inline-size] md:pb-4 md:pt-3 short:pb-2 short:pt-2",
        // Na tela inicial o campo fecha a página. Na conversa ele divide a altura com ela.
        writer && "max-md:pb-3.5 max-md:pt-2.5"
      )}
    >
      <div className={cn(writer && STATEMENT_INDENT)}>
        {/* O campo é o mesmo a conversa inteira, e nele cabe qualquer mensagem: o nome dele diz as duas coisas. */}
        <span id={`${id}-name`} hidden>
          {t("label")}
        </span>
        {(label || hint) && (
          // Lado a lado só com largura, ou quando falta altura.
          <div className="mb-1.5 items-baseline justify-between gap-x-4 md:flex md:flex-wrap short:mb-1 short:flex short:flex-wrap">
            {label && (
              <label id={`${id}-label`} htmlFor={`${id}-field`} className="block font-semibold">
                {label}
              </label>
            )}
            {hint && (
              <p id={`${id}-hint`} className="text-pretty text-sm text-ink-2">
                {t(`hint.${hint}`)}
              </p>
            )}
          </div>
        )}
        <div className="relative flex flex-wrap items-center gap-2">
          {writer && (
            // Quem escreve fica na margem, como em cada fala dele. Já se ouve o nome na barra e no histórico.
            <span
              aria-hidden="true"
              className="absolute bottom-0 right-full hidden h-11 w-[72px] items-center pr-1 text-sm font-semibold text-pen beside:flex min-[1100px]:beside:w-[100px] min-[1100px]:beside:pr-3"
            >
              <span className="truncate">{writer}</span>
            </span>
          )}
          {replies}
          {/* Mais estreito que isto o campo não serve: ele desce, e as respostas ficam na linha de cima. */}
          <form
            onSubmit={handleSubmit}
            className="flex min-w-0 flex-[1_1_12rem] gap-2 md:flex-[1_1_14rem]"
          >
            <input
              ref={inputRef}
              id={`${id}-field`}
              name="message"
              type="text"
              value={value}
              onChange={handleChange}
              placeholder={isDocument(prompt) ? undefined : t(`placeholder.${prompt}`)}
              inputMode={expects && DIGITS_ONLY.includes(expects) ? "numeric" : "text"}
              enterKeyHint="send"
              autoComplete="off"
              aria-labelledby={ids(label && "label", "name")}
              aria-describedby={ids(hint && "hint", (error || notice) && "note")}
              aria-invalid={Boolean(error)}
              className={cn("field min-w-0 flex-1", mask && "tabular-nums")}
            />
            <Button
              type="submit"
              // Sem nada escrito não há o que enviar, e o botão cheio da tela é o de outra ação.
              variant={quiet || !value.trim() ? "secondary" : "primary"}
              disabled={!isAppReady}
              aria-disabled={pending || tooLong}
              className="shrink-0 disabled:animate-hold-look aria-disabled:animate-hold-look"
            >
              {t("send")}
            </Button>
          </form>
        </div>
        {error ? (
          <p
            ref={errorRef}
            id={`${id}-note`}
            role="alert"
            className="mt-2 flex scroll-mb-4 gap-2 font-semibold text-fail"
          >
            <AlertCircle size={18} className="mt-[3px] shrink-0" aria-hidden="true" />
            <span className="min-w-0 text-pretty">{error}</span>
          </p>
        ) : (
          notice && (
            <p id={`${id}-note`} className="mt-2 text-pretty text-sm text-ink-2">
              {notice}
            </p>
          )
        )}
      </div>
    </div>
  );
}
