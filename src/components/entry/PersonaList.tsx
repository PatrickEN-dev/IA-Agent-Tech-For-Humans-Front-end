"use client";

import type { ComponentProps } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatAmount } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DemoPersona } from "@/types/api";

const GOALS = ["denied", "review", "approved", "at_ceiling"] as const;

/**
 * As medidas são em letras, para a tabela crescer com o texto. Sem lugar para as quatro colunas, os números
 * vão para baixo do nome. Sem lugar nem para eles, cada um tem a sua linha, com o nome da coluna à vista.
 */
const COLUMNS =
  "gap-x-1.5 text-md leading-[1.4] [@container_(min-width:13em)]:grid-cols-[2.6em_1fr_1fr] [@container_(min-width:19em)]:grid-cols-[minmax(0,1fr)_2.6em_4.6em_4.6em]";
const FIGURE = "whitespace-nowrap text-right tabular-nums";
const FIRST_FIGURE = "[@container_(min-width:13em)_and_(max-width:18.99em)]:text-left";

function Figure({ label, className, children }: ComponentProps<"span"> & { label: string }) {
  return (
    <span className={cn(FIGURE, className)}>
      <span className="float-left text-ink-2 [@container_(min-width:13em)]:sr-only">{label}</span>{" "}
      {children}
    </span>
  );
}

interface PersonaRowProps {
  persona: DemoPersona;
  disabled?: boolean;
  onSelect: (personaId: string) => void;
}

function PersonaRow({ persona, disabled, onSelect }: PersonaRowProps) {
  const t = useTranslations("entry");
  const locale = useLocale();
  const goal = GOALS.find((known) => known === persona.goal_code);

  return (
    <button
      type="button"
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onSelect(persona.id);
      }}
      className={cn(
        "grid",
        COLUMNS,
        // O realce passa da coluna dos dois lados, para o texto dentro dele ficar na linha do resto. Em `px`,
        // como a margem da página: em `rem`, com a letra em 200%, ele passava dela e a tela rolava de lado.
        "-mx-[12px] w-[calc(100%+24px)] px-[12px] pb-[9px] pt-2 text-left focus-visible:outline-offset-[-3px]",
        disabled ? "cursor-default text-ink-2" : "hover:bg-quiet"
      )}
    >
      <span className="col-span-full [@container_(min-width:19em)]:col-span-1">
        <span className={cn("font-semibold [overflow-wrap:anywhere]", !disabled && "link-inline")}>
          {persona.nome}
        </span>
      </span>{" "}
      <Figure label={t("column.score")} className={FIRST_FIGURE}>
        {persona.score}
      </Figure>{" "}
      <Figure label={t("column.limit")}>{formatAmount(persona.limite_atual, locale)}</Figure>{" "}
      <Figure label={t("column.ceiling")}>
        {formatAmount(persona.max_limit_for_score, locale)}
      </Figure>{" "}
      {goal && <span className="col-span-full text-sm text-ink-2">{t(`goal.${goal}`)}</span>}
    </button>
  );
}

interface PersonaListProps extends Pick<PersonaRowProps, "disabled" | "onSelect"> {
  personas: DemoPersona[];
}

/**
 * Os clientes de demonstração, cada um com os números e o que ele mostra. A moeda está no texto acima da
 * lista. Os nomes das colunas são só para os olhos: cada botão diz os seus ao leitor de tela.
 */
export function PersonaList({ personas, disabled, onSelect }: PersonaListProps) {
  const t = useTranslations("entry.column");
  return (
    <div className="[container-type:inline-size]">
      <div
        aria-hidden="true"
        className={cn(
          COLUMNS,
          "hidden border-b-2 border-ink pb-1.5 text-ink-2 [@container_(min-width:13em)]:grid"
        )}
      >
        <span className="hidden text-sm [@container_(min-width:19em)]:inline">{t("customer")}</span>
        <span className={cn(FIGURE, FIRST_FIGURE, "text-sm")}>{t("score")}</span>
        <span className={cn(FIGURE, "text-sm")}>{t("limit")}</span>
        <span className={cn(FIGURE, "text-sm")}>{t("ceiling")}</span>
      </div>
      <ul className="mt-1.5">
        {personas.map((persona) => (
          <li key={persona.id}>
            <PersonaRow persona={persona} disabled={disabled} onSelect={onSelect} />
          </li>
        ))}
      </ul>
    </div>
  );
}
