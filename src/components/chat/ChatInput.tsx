"use client";

import {
  useEffectEvent,
  useId,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
  type RefObject,
} from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { promptFor, type PromptKey } from "@/lib/conversation/expectations";
import { maskWhileTyping, type MaskKind } from "@/lib/masks";
import { cn } from "@/lib/utils";
import type { Expects, OrchestratorState } from "@/types/api";

// Abaixo do MAX_MESSAGE_LENGTH do back-end (2000). Não vira `maxLength` no campo: o navegador
// cortaria o fim de um texto colado sem dizer nada, e o cliente enviaria só metade do que quis dizer.
const MAX_MESSAGE_LENGTH = 1000;

const MASKED: Partial<Record<Expects, MaskKind>> = { cpf: "cpf", date: "date", cep: "cep" };

/**
 * Só o que é respondido apenas com números. O teclado numérico do iPhone não tem letras, e nos
 * campos de CPF, CEP e valor o cliente também pode escrever "criar conta", "pular" ou "10 mil".
 */
const DIGITS_ONLY: readonly Expects[] = ["date", "integer"];

const PROMPTS_WITH_HINT = [
  "cpf",
  "date",
  "limit",
  "income",
  "expenses",
  "employment",
  "currency",
  "currency_to",
  "signup_cpf",
  "signup_cep",
] as const satisfies readonly PromptKey[];

const neverChanges = () => () => {};

interface ChatInputProps {
  inputRef: RefObject<HTMLInputElement | null>;
  state: OrchestratorState;
  expects: Expects | null;
  /** Uma resposta está a caminho: dá para escrever, mas ainda não para enviar. */
  pending: boolean;
  /** Na tela inicial o convite são os roteiros: o botão do campo não disputa com eles. */
  quiet?: boolean;
  /** Aviso fixo abaixo do campo (dados fictícios no ambiente de demonstração). */
  notice: string | null;
  /** O que já estava escrito antes de a tela ser remontada, e quem guarda o que se escreve. */
  savedDraft: string;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
}

export function ChatInput({
  inputRef,
  state,
  expects,
  pending,
  quiet,
  notice,
  savedDraft,
  onDraft,
  onSend,
}: ChatInputProps) {
  const t = useTranslations("composer");
  const hintId = useId();
  const [value, setValue] = useState(savedDraft);
  const tooLong = value.length > MAX_MESSAGE_LENGTH;

  const write = (text: string) => {
    setValue(text);
    onDraft(text);
  };

  const prompt = promptFor(state, expects);
  const hint = PROMPTS_WITH_HINT.find((known) => known === prompt);
  const mask = expects ? MASKED[expects] : undefined;

  // A tela sai pronta do servidor, e em um 4G lento o app leva uns dois segundos para assumir. Nesse
  // tempo o Enter enviaria o formulário do jeito antigo, com o CPF digitado no endereço da página. Com o
  // botão desativado o navegador não envia nada, e o que já foi escrito continua no campo.
  const isAppReady = useSyncExternalStore(neverChanges, () => true, () => false);
  const keepTyped = useEffectEvent(() => {
    const typed = inputRef.current?.value;
    if (typed && typed !== value) write(mask ? maskWhileTyping(mask, typed, value, true) : typed);
  });
  useLayoutEffect(() => keepTyped(), []);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value: next, selectionStart } = event.target;
    write(mask ? maskWhileTyping(mask, next, value, selectionStart === next.length) : next);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (pending || tooLong || !value.trim()) return;
    onSend(value);
    write("");
    inputRef.current?.focus();
  };

  return (
    <div className="px-4 pb-3 pt-3 short:pb-2 short:pt-2 md:px-6">
      <form onSubmit={handleSubmit} className="flex gap-2">
        {/* 16 px no celular: abaixo disso o Safari do iPhone dá zoom na página ao focar. */}
        <input
          ref={inputRef}
          name="message"
          type="text"
          value={value}
          onChange={handleChange}
          placeholder={t(`placeholder.${prompt}`)}
          inputMode={expects && DIGITS_ONLY.includes(expects) ? "numeric" : "text"}
          enterKeyHint="send"
          autoComplete="off"
          aria-label={t("label")}
          aria-describedby={hintId}
          aria-invalid={tooLong}
          className="h-11 min-w-0 flex-1 rounded border border-line-control bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-navy-ink focus:outline-none focus:ring-2 focus:ring-navy-ink/60 md:h-10 md:text-sm"
        />
        <Button
          type="submit"
          variant={quiet ? "secondary" : "primary"}
          disabled={!isAppReady}
          aria-disabled={pending || tooLong}
          className="max-md:h-11"
        >
          {t("send")}
        </Button>
      </form>
      <p
        id={hintId}
        role={tooLong ? "alert" : undefined}
        className={cn("mt-2 text-xs", tooLong ? "text-danger" : "text-ink-muted")}
      >
        {tooLong ? (
          t("too_long", { max: MAX_MESSAGE_LENGTH })
        ) : hint ? (
          t(`hint.${hint}`)
        ) : (
          // Um teclado na tela já tem a tecla de enviar.
          <span className="hidden sm:inline sm:touch:hidden">{t("enter_to_send")}</span>
        )}
      </p>
      {notice && (
        <p className="mt-2 rounded border border-accent/50 bg-accent/5 px-2.5 py-1.5 text-xs leading-relaxed text-ink-muted">
          {notice}
        </p>
      )}
    </div>
  );
}
