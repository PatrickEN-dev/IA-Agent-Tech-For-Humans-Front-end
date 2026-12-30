import { useTranslations } from "next-intl";
import { PanelAction } from "./PanelAction";

/** A entrada do painel para o acesso de um agente de fora. */
export function AgentAccessTeaser({ active, onOpen }: { active: boolean; onOpen: () => void }) {
  const t = useTranslations("agent_access");
  return (
    <section className="border-b border-line px-4 py-3">
      <h2 className="text-sm font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {t(active ? "teaser_active" : "teaser")}
      </p>
      <div className="-mx-2 mt-1">
        <PanelAction aria-haspopup="dialog" onClick={onOpen}>
          {t(active ? "manage" : "open")}
        </PanelAction>
      </div>
    </section>
  );
}
