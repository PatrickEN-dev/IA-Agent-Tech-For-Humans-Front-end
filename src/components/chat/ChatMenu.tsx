"use client";

import { useTranslations } from "next-intl";
import { PanelAction } from "@/components/account/PanelAction";
import { setBehindTheScenes, useBehindTheScenes } from "@/components/trace/behindTheScenes";
import { SwitchTrack } from "@/components/trace/SwitchTrack";
import { Sheet } from "@/components/ui/Sheet";
import { isAtTheDoor } from "@/lib/conversation/selectors";
import { toggleTheme } from "@/lib/theme";
import { SidePanel, type SidePanelProps } from "./SidePanel";

function Preferences({ hasTrace }: { hasTrace: boolean }) {
  const t = useTranslations("header");
  const tTrace = useTranslations("trace");
  const shown = useBehindTheScenes();

  return (
    <section className="border-b border-line px-4 py-3">
      <h2 className="text-sm font-semibold text-ink">{t("display")}</h2>
      <ul className="-mx-2 mt-1">
        {hasTrace && (
          <li>
            <PanelAction
              role="switch"
              aria-checked={shown}
              onClick={() => setBehindTheScenes(!shown)}
              className="flex items-center justify-between gap-4 py-2"
            >
              <span>
                {tTrace("switch")}
                <span className="block text-xs text-ink-muted">{tTrace("switch_hint")}</span>
              </span>
              <SwitchTrack on={shown} tone="dark" />
            </PanelAction>
          </li>
        )}
        <li>
          <PanelAction onClick={toggleTheme}>{t("toggle_theme")}</PanelAction>
        </li>
      </ul>
    </section>
  );
}

interface ChatMenuProps extends Omit<SidePanelProps, "embedded" | "onUse" | "children"> {
  hasTrace: boolean;
  onClose: () => void;
}

/** O menu do celular: o painel lateral e o que não coube na barra do topo. */
export function ChatMenu({ hasTrace, onClose, ...panel }: ChatMenuProps) {
  const t = useTranslations();
  const title = isAtTheDoor(panel.chat.state) ? t("header.menu") : t("panel.title");
  return (
    <Sheet title={title} narrowOnly onClose={onClose}>
      {/* O painel cobre a conversa: usar algo dele fecha a janela, para ver o resultado. */}
      <SidePanel {...panel} embedded onUse={onClose}>
        <Preferences hasTrace={hasTrace} />
      </SidePanel>
    </Sheet>
  );
}
