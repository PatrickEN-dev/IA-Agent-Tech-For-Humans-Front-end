"use client";

import { useTranslations } from "next-intl";
import { Bubble } from "@/components/ui/Bubble";

const DELAYS = ["0ms", "150ms", "300ms"];

/**
 * Resposta a caminho. Aparece só se a espera passar de 0,3 segundo.
 *
 * Quem usa leitor de tela é avisado pelo Announcer, e só se demorar.
 */
export function TypingIndicator({ slow }: { slow: boolean }) {
  const t = useTranslations("conversation");
  return (
    <div aria-hidden="true" className="flex animate-late-in flex-col gap-[3px]">
      <Bubble first className="p-0">
        <span className="flex gap-[5px] px-4 py-[0.9375rem]">
          {DELAYS.map((delay) => (
            <span
              key={delay}
              style={{ animationDelay: delay }}
              className="h-[7px] w-[7px] animate-dot rounded-full bg-ink-2"
            />
          ))}
        </span>
      </Bubble>
      {slow && <p className="mt-1.5 text-note text-ink-2">{t("still_waiting")}</p>}
    </div>
  );
}
