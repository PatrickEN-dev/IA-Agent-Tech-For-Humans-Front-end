"use client";

import { useId, useState, type ChangeEvent, type FormEvent, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { promptFor, type PromptKey } from "@/lib/conversation/expectations";
import { maskWhileTyping, type MaskKind } from "@/lib/masks";
import type { Expects, OrchestratorState } from "@/types/api";

// Abaixo do MAX_MESSAGE_LENGTH do back-end (2000), que responde com um pedido de resumo.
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
  "currency",
  "currency_to",
  "signup_cpf",
  "signup_cep",
] as const satisfies readonly PromptKey[];

interface ChatInputProps {
  inputRef: RefObject<HTMLInputElement | null>;
  state: OrchestratorState;
  expects: Expects | null;
  /** Uma resposta está a caminho: dá para escrever, mas ainda não para enviar. */
  pending: boolean;
  /** Aviso fixo abaixo do campo (dados fictícios no ambiente de demonstração). */
  notice: string | null;
  onSend: (text: string) => void;
}

export function ChatInput({ inputRef, state, expects, pending, notice, onSend }: ChatInputProps) {
  const t = useTranslations("composer");
  const hintId = useId();
  const [value, setValue] = useState("");

  const prompt = promptFor(state, expects);
  const hint = PROMPTS_WITH_HINT.find((known) => known === prompt);
  const mask = expects ? MASKED[expects] : undefined;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value: next, selectionStart } = event.target;
    setValue(mask ? maskWhileTyping(mask, next, value, selectionStart === next.length) : next);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (pending || !value.trim()) return;
    onSend(value);
    setValue("");
    inputRef.current?.focus();
  };

  return (
    <div className="px-4 pb-3 pt-3 md:px-6">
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
          maxLength={MAX_MESSAGE_LENGTH}
          autoComplete="off"
          aria-label={t("label")}
          aria-describedby={hintId}
          className="h-11 min-w-0 flex-1 rounded border border-line-control bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-navy-ink focus:outline-none focus:ring-2 focus:ring-navy-ink/60 md:h-10 md:text-sm"
        />
        <Button type="submit" aria-disabled={pending} className="max-md:h-11">
          {t("send")}
        </Button>
      </form>
      <p id={hintId} className="mt-2 text-xs text-ink-muted">
        {hint ? t(`hint.${hint}`) : <span className="hidden sm:inline">{t("enter_to_send")}</span>}
      </p>
      {notice && (
        <p className="mt-2 rounded border border-accent/50 bg-accent/5 px-2.5 py-1.5 text-xs leading-relaxed text-ink-muted">
          {notice}
        </p>
      )}
    </div>
  );
}
