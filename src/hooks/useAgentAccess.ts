import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { describeFailure, type Failure } from "@/lib/conversation/failure";
import type { SessionView } from "@/lib/conversation/state";
import { accountApi } from "@/services/people.service";
import type { AgentAccess } from "@/types/api";

interface Known {
  access: AgentAccess | null;
  token: string | null;
}

const NOTHING: Known = { access: null, token: null };

/**
 * O acesso de um agente de fora a esta conta: consultar, criar e revogar.
 *
 * O que se sabe fica separado por sessão, porque o id muda quando o visitante troca de cliente ou
 * reinicia a demonstração, e a resposta de uma pode chegar depois da outra.
 *
 * O token fica só na memória e só até a janela fechar. Guardá-lo no navegador faria o "aparece
 * uma vez" da tela ser mentira.
 */
export function useAgentAccess(session: SessionView) {
  const locale = useLocale();
  const [known, setKnown] = useState<Record<string, Known>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  /** Por sessão, quantas vezes se perguntou ou se mudou algo: uma consulta ultrapassada não vale. */
  const steps = useRef(new Map<string, number>());
  const sessionId = session.account ? session.session_id : null;
  const { access, token } = (sessionId && known[sessionId]) || NOTHING;

  const advance = useCallback((id: string) => {
    const step = (steps.current.get(id) ?? 0) + 1;
    steps.current.set(id, step);
    return step;
  }, []);

  const learn = useCallback((id: string, changes: Partial<Known>) => {
    advance(id);
    setKnown((all) => ({ ...all, [id]: { ...(all[id] ?? NOTHING), ...changes } }));
  }, [advance]);

  const reload = useCallback(async () => {
    if (!sessionId) return;
    const asked = advance(sessionId);
    await accountApi.getAgentAccess(sessionId, { locale }).then(
      (found) => {
        if (asked === steps.current.get(sessionId)) learn(sessionId, { access: found });
      },
      () => {
        // O recurso é um extra: sem resposta, fica o que já se sabia.
      }
    );
  }, [sessionId, locale, learn, advance]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // O acesso vence sem aviso. Perguntar de novo nessa hora encerra as consultas periódicas da
  // conversa, que só existem por causa dele e mantêm acordado um servidor gratuito.
  const expiresAt = access?.expires_at ?? null;
  useEffect(() => {
    const left = expiresAt === null ? 0 : Date.parse(expiresAt) - Date.now();
    if (left <= 0) return;
    const timer = setTimeout(() => void reload(), left + 1000);
    return () => clearTimeout(timer);
  }, [expiresAt, reload]);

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
        const request = { max_amount: maxAmount };
        const { token: created, ...granted } = await accountApi.createAgentAccess(id, request, {
          locale,
        });
        learn(id, { access: granted, token: created ?? null });
      }),
    revoke: () =>
      run(async (id) => {
        await accountApi.revokeAgentAccess(id, { locale });
        learn(id, { token: null, access: access && { ...access, expires_at: null, calls: [] } });
      }),
    forgetToken: () => {
      if (sessionId && token) learn(sessionId, { token: null });
      setFailure(null);
    },
  };
}

export type AgentAccessControl = ReturnType<typeof useAgentAccess>;
