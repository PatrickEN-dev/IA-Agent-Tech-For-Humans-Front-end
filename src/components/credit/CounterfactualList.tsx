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
            <div key={key} className={cn(key === "unreachable" && "text-ink-2")}>
              <h4 className="flex items-center gap-1.5 text-md font-semibold">
                <Icon size={16} strokeWidth={2.6} className="shrink-0" aria-hidden="true" />
                {t(key)}
              </h4>
              {/* role: o Safari deixa de anunciar como lista a que não tem o marcador do navegador. */}
              <ul role="list" className="space-y-1.5">
                {found.map((item) => (
                  <li key={item.code + item.text} lang={lang}>
                    {keepMoneyTogether(item.text)}
                  </li>
                ))}
              </ul>
            </div>
          )
      )}
    </div>
  );
}
