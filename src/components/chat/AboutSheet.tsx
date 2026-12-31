"use client";

import { useTranslations } from "next-intl";
import { RowText, SHEET_ROW, SheetRow } from "@/components/account/SheetRow";
import { GITHUB } from "@/components/site/links";
import { ExternalLink } from "@/components/site/ProjectLinks";
import { setBehindTheScenes, useBehindTheScenes } from "@/components/trace/behindTheScenes";
import { SwitchTrack } from "@/components/trace/SwitchTrack";
import { Sheet } from "@/components/ui/Sheet";
import type { AgentAccessControl } from "@/hooks/useAgentAccess";
import { Link } from "@/i18n/navigation";

interface AboutSheetProps {
  /** Há bastidores para mostrar ou esconder. */
  hasTrace: boolean;
  /** O exemplo do custo começa outra conversa, e quem está em uma precisa saber disso antes. */
  hasConversation: boolean;
  agent: AgentAccessControl;
  onOpenAgent: () => void;
  /** Começa na conversa o exemplo que mostra o custo de cada resposta. Quem chama fecha a janela. */
  onStartCost: () => void;
  onClose: () => void;
}

function BehindTheScenesRow() {
  const t = useTranslations("about");
  const shown = useBehindTheScenes();
  return (
    <SheetRow
      role="switch"
      aria-checked={shown}
      onClick={() => setBehindTheScenes(!shown)}
      detail={<SwitchTrack on={shown} />}
      className="flex-nowrap"
    >
      {t("behind")}
      <span className="block text-sm text-ink-2">{t("behind_detail")}</span>
    </SheetRow>
  );
}

/** Sobre o projeto: o que há para ver fora da conversa, e o que o assistente nunca pede. */
export function AboutSheet({
  hasTrace,
  hasConversation,
  agent,
  onOpenAgent,
  onStartCost,
  onClose,
}: AboutSheetProps) {
  const t = useTranslations("about");
  const tReview = useTranslations("review.empty");

  return (
    <Sheet title={t("title")} onClose={onClose}>
      <p className="px-5 pb-3 text-ink-2 md:px-6">
        {t.rich("text", {
          author: (text) => <ExternalLink href={GITHUB.author}>{text}</ExternalLink>,
        })}
      </p>
      <ul role="list">
        <li>
          <Link href="/how-it-works" className={SHEET_ROW}>
            <RowText>{t("how")}</RowText>
          </Link>
        </li>
        <li>
          <Link href="/review" className={SHEET_ROW}>
            <RowText detail={t("desk_detail")}>{t("desk")}</RowText>
          </Link>
        </li>
        <li>
          <SheetRow
            detail={hasConversation ? tReview("start_note") : undefined}
            onClick={onStartCost}
          >
            {t("cost")}
          </SheetRow>
        </li>
        {hasTrace && (
          <li>
            <BehindTheScenesRow />
          </li>
        )}
        {agent.access && (
          <li>
            <SheetRow
              aria-haspopup="dialog"
              detail={agent.active ? t("agent_active") : undefined}
              onClick={onOpenAgent}
            >
              {t("agent")}
            </SheetRow>
          </li>
        )}
        {(["front", "back"] as const).map((side) => (
          <li key={side}>
            <ExternalLink href={GITHUB[side]} className={SHEET_ROW}>
              <RowText detail={t("github")}>{t(`code_${side}`)}</RowText>
            </ExternalLink>
          </li>
        ))}
      </ul>
      <p className="mx-5 mb-6 mt-3 border-t border-line pt-4 text-sm text-ink-2 md:mx-6">
        {t("safety")}
      </p>
    </Sheet>
  );
}
