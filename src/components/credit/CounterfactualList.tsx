"use client";

import { Check, Minus } from "lucide-react";
import { useTranslations } from "next-intl";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Counterfactual, Locale } from "@/types/api";

interface CounterfactualListProps {
  items: Counterfactual[];
  /** Idioma das frases, que vêm prontas do back-end. */
  lang?: Locale;
}

/**
 * O que levaria a outro resultado, separado entre o que dá para fazer e o que não dá.
 *
 * A separação vem em palavras e em grupos. Só a cor ou um ícone deixaria "não chega lá" parecer
 * um conselho a seguir.
 */
export function CounterfactualList({ items, lang }: CounterfactualListProps) {
  const t = useTranslations("credit.counterfactual");
  const groups = [
    { key: "reachable", icon: Check, items: items.filter((item) => item.reachable) },
    { key: "unreachable", icon: Minus, items: items.filter((item) => !item.reachable) },
  ] as const;

  return (
    <div className="space-y-3">
      {groups.map(
        ({ key, icon: Icon, items: found }) =>
          found.length > 0 && (
            <div key={key}>
              <p className="text-xs font-medium text-ink-muted">{t(key)}</p>
              <ul className="mt-1 space-y-1.5">
                {found.map((item) => (
                  <li key={item.code + item.text} className="flex gap-2">
                    <Icon
                      size={15}
                      className={cn(
                        "mt-[3px] shrink-0",
                        key === "reachable" ? "text-success" : "text-ink-muted"
                      )}
                      aria-hidden="true"
                    />
                    <span
                      lang={lang}
                      className={cn("min-w-0", key === "reachable" ? "text-ink" : "text-ink-muted")}
                    >
                      {keepMoneyTogether(item.text)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )
      )}
    </div>
  );
}
