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
    <section>
      <h2 className="font-bold">{t("display")}</h2>
      <ul className="mt-1">
        {hasTrace && (
          <li>
            <PanelAction
              role="switch"
              aria-checked={shown}
              onClick={() => setBehindTheScenes(!shown)}
              className="w-full justify-between gap-4 py-1.5 text-ink no-underline hover:underline"
            >
              <span>
                {tTrace("switch")}
                <span className="block text-sm text-ink-2">{tTrace("switch_hint")}</span>
              </span>
              <SwitchTrack on={shown} />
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
      <div className="column pb-6 pt-1 [--column-right:20px] [--column-left:20px]">
        <SidePanel {...panel} embedded onUse={onClose}>
          <Preferences hasTrace={hasTrace} />
        </SidePanel>
      </div>
    </Sheet>
  );
}
