import { useCallback, useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { describeFailure, type Failure } from "@/lib/conversation/failure";
import type { CallContext } from "@/services/api.service";

export interface Remote<T> {
  /** `null` até chegar. Atualizar mantém o valor anterior na tela. */
  value: T | null;
  loading: boolean;
  /** O back-end respondeu que não tem isto (404 fora do modo demo). */
  missing: boolean;
  failure: Failure | null;
  reload: () => void;
}

type Snapshot<T> = Omit<Remote<T>, "reload">;

/** Uma leitura da API para uma página que já está pronta sem ela. `load` precisa ser estável. */
export function useRemote<T>(load: (context: CallContext) => Promise<T | null>): Remote<T> {
  const locale = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Snapshot<T>>({
    value: null,
    loading: true,
    missing: false,
    failure: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    load({ locale, signal }).then(
      (value) => {
        if (signal.aborted) return;
        setState({ value, loading: false, missing: value === null, failure: null });
      },
      (error: unknown) => {
        if (signal.aborted) return;
        setState((previous) => ({ ...previous, loading: false, failure: describeFailure(error) }));
      }
    );
    return () => controller.abort();
  }, [load, locale, attempt]);

  const reload = useCallback(() => {
    // A falha fica até a resposta: o botão que a pessoa acabou de usar não pode sumir do foco.
    setState((previous) => ({ ...previous, loading: true }));
    setAttempt((count) => count + 1);
  }, []);

  return { ...state, reload };
}
