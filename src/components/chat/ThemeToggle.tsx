"use client";

import { useLayoutEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { applyTheme, toggleTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("header");

  // Trocar de idioma remonta o <html>, e o React não conhece o atributo que o theme.js pôs lá.
  useLayoutEffect(applyTheme, []);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={t("toggle_theme")}
      title={t("toggle_theme")}
      className={cn(
        // O desenho desce um pouco: apoiado na linha das letras, ele parecia mais alto que elas.
        "grid h-[44px] w-[44px] place-items-center rounded-full hover:bg-quiet [&>svg]:translate-y-[3px]",
        className
      )}
    >
      {/* Quem escolhe o ícone é o CSS: o servidor não sabe o tema e não pode adivinhar. */}
      <Moon size={19} className="dark:hidden" aria-hidden="true" />
      <Sun size={19} className="hidden dark:block" aria-hidden="true" />
    </button>
  );
}
