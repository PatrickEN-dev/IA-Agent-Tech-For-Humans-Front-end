import { useTranslations } from "next-intl";
import { PanelAction } from "./PanelAction";

/** A entrada do painel para o acesso de um agente de fora. */
export function AgentAccessTeaser({ active, onOpen }: { active: boolean; onOpen: () => void }) {
  const t = useTranslations("agent_access");
  return (
    <section>
      <h2 className="font-bold">{t("title")}</h2>
      <p className="mt-0.5 text-sm text-ink-2">{t(active ? "teaser_active" : "teaser")}</p>
      <PanelAction aria-haspopup="dialog" onClick={onOpen}>
        {t(active ? "manage" : "open")}
      </PanelAction>
    </section>
  );
}
