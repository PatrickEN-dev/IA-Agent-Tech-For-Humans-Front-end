"use client";

import { useTranslations } from "next-intl";

interface CreateAccountButtonProps {
  disabled?: boolean;
  onClick: () => void;
}

/** Depois da lista de clientes: a saída de quem prefere entrar com um cadastro próprio. */
export function CreateAccountButton({ disabled, onClick }: CreateAccountButtonProps) {
  const t = useTranslations("persona");
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="mt-2 min-h-11 w-full rounded border border-dashed border-line-strong px-3 py-2 text-sm font-medium text-navy-ink transition-colors hover:border-navy-ink hover:bg-navy-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-ink disabled:cursor-not-allowed disabled:opacity-60"
    >
      {t("create_account")}
    </button>
  );
}
