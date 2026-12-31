"use client";

import { useTranslations } from "next-intl";
import { YourData } from "@/components/account/YourData";
import { Sheet } from "@/components/ui/Sheet";
import type { AgentAccessControl } from "@/hooks/useAgentAccess";
import type { Chat } from "@/hooks/useChat";

interface DataSheetProps {
  chat: Chat;
  agent: AgentAccessControl;
  /** Chamado depois que o servidor apagou os dados do visitante. */
  onDeleted: () => Promise<void>;
  onClose: () => void;
}

/** Meus dados. A janela cobre a conversa: reiniciar ou apagar a fecha, para ver o resultado. */
export function DataSheet({ chat, agent, onDeleted, onClose }: DataSheetProps) {
  const t = useTranslations("my_data");
  const { session, pending } = chat.state;

  return (
    <Sheet title={t("title")} onClose={onClose}>
      {session.account ? (
        <YourData
          session={session}
          pending={pending}
          onReset={() => {
            onClose();
            // A cópia nova não tem os acessos da antiga, e o id da sessão pode continuar o mesmo.
            void chat.resetDemo().then(agent.reload);
          }}
          onDeleted={() => {
            onClose();
            return onDeleted();
          }}
        />
      ) : (
        // A sessão terminou com a janela aberta, ou o servidor não diz de quem é a conta.
        <p className="px-5 pb-6 text-ink-2 md:px-6">{t("not_found")}</p>
      )}
    </Sheet>
  );
}
