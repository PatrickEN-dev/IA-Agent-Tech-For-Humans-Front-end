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
        "grid h-8 w-8 place-items-center rounded border border-white/40 text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white",
        className
      )}
    >
      {/* Quem escolhe o ícone é o CSS: o servidor não sabe o tema e não pode adivinhar. */}
      <Moon size={15} className="dark:hidden" aria-hidden="true" />
      <Sun size={15} className="hidden dark:block" aria-hidden="true" />
    </button>
  );
}
