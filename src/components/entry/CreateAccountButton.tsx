"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

interface CreateAccountButtonProps {
  disabled?: boolean;
  onClick: () => void;
}

/** Depois da lista de clientes: a saída de quem prefere entrar com um cadastro próprio. */
export function CreateAccountButton({ disabled, onClick }: CreateAccountButtonProps) {
  const t = useTranslations("persona");
  return (
    <Button
      variant="secondary"
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onClick();
      }}
      className="mt-3 w-full"
    >
      {t("create_account")}
    </Button>
  );
}
