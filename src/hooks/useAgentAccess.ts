import { useCallback, useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { describeFailure, type Failure } from "@/lib/conversation/failure";
import type { SessionView } from "@/lib/conversation/store";
import { accountApi } from "@/services/people.service";
import type { AgentAccess } from "@/types/api";

interface AgentState {
  sessionId: string;
  access: AgentAccess;
}

/**
 * O acesso de um agente de fora a esta conta: consultar, criar e revogar.
 *
 * O token fica só na memória e só até a janela fechar. Guardá-lo no navegador faria o "aparece
 * uma vez" da tela ser mentira.
 */
export function useAgentAccess(session: SessionView) {
  const locale = useLocale();
  const [state, setState] = useState<AgentState | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const sessionId = session.account ? session.session_id : null;

  const reload = useCallback(async () => {
    if (!sessionId) return;
    await accountApi.getAgentAccess(sessionId, { locale }).then(
      (access) => setState(access && { sessionId, access }),
      () => {
        // O recurso é um extra: sem resposta, fica o que já se sabia.
      }
    );
  }, [sessionId, locale]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const run = async (action: (id: string) => Promise<void>) => {
    if (!sessionId || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await action(sessionId);
    } catch (error) {
      setFailure(describeFailure(error));
    } finally {
      setBusy(false);
    }
  };

  // O estado de outra sessão não vale para esta: o id muda quando o visitante troca de cliente.
  const access = state?.sessionId === sessionId ? state.access : null;

  return {
    /** `null` quando o servidor não oferece o recurso ou ainda não respondeu. */
    access,
    active: access !== null && access.expires_at !== null,
    token,
    busy,
    failure,
    reload,
    create: (maxAmount: number) =>
      run(async (id) => {
        const { token: created, ...granted } = await accountApi.createAgentAccess(
          id,
          { max_amount: maxAmount },
          { locale }
        );
        setToken(created ?? null);
        setState({ sessionId: id, access: granted });
      }),
    revoke: () =>
      run(async (id) => {
        await accountApi.revokeAgentAccess(id, { locale });
        setToken(null);
        await reload();
      }),
    forgetToken: () => {
      setToken(null);
      setFailure(null);
    },
  };
}

export type AgentAccessControl = ReturnType<typeof useAgentAccess>;
