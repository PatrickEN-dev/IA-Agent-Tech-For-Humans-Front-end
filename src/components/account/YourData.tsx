"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { Unbroken } from "@/components/ui/Unbroken";
import { describeFailure } from "@/lib/conversation/failure";
import type { SessionView } from "@/lib/conversation/state";
import { exportFor } from "@/lib/country/export";
import { saveJson } from "@/lib/download";
import { accountApi } from "@/services/people.service";
import type { SupportCase } from "@/types/api";
import { SheetRow } from "./SheetRow";

interface YourDataProps {
  session: SessionView;
  pending: boolean;
  onReset: () => void;
  /** Chamado depois que o servidor apagou a conta. */
  onDeleted: () => Promise<void>;
}

function ConfirmDelete({
  busy,
  onConfirm,
  onKeep,
}: {
  busy: boolean;
  onConfirm: () => void;
  onKeep: () => void;
}) {
  const t = useTranslations("my_data");
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  // O foco vai para a pergunta, e não para o botão que apaga.
  useEffect(() => ref.current?.focus(), []);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="group"
      aria-labelledby={titleId}
      className="paper mx-5 mt-2 scroll-mb-4 p-4 md:mx-6"
    >
      <p id={titleId} className="font-semibold">
        {t("confirm_title")}
      </p>
      <p className="mt-1 text-sm">{t("confirm_text")}</p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Button aria-disabled={busy} onClick={onConfirm}>
          {t("confirm")}
        </Button>
        <Button variant="secondary" aria-disabled={busy} onClick={onKeep}>
          {t("keep")}
        </Button>
      </div>
    </div>
  );
}

/**
 * Os atendimentos do cliente. O registro de um cartão roubado só existia no texto da resposta, que
 * sobe com a conversa, e no arquivo baixado.
 *
 * Nenhum campo da resposta diz que um caso foi aberto, então a pergunta se repete quando a conversa
 * anda (`revision`). Em silêncio: sem a lista, o painel só não mostra a linha.
 */
function useSupportCases({ account, session_id: sessionId, revision }: SessionView): SupportCase[] {
  const locale = useLocale();
  const [known, setKnown] = useState<{ sessionId: string; cases: SupportCase[] } | null>(null);

  useEffect(() => {
    if (!account || !sessionId) return;
    const controller = new AbortController();
    const { signal } = controller;
    accountApi.listSupportCases(sessionId, { locale, signal }).then(
      (cases) => {
        if (!signal.aborted) setKnown({ sessionId, cases });
      },
      () => {}
    );
    return () => controller.abort();
  }, [account, sessionId, revision, locale]);

  // Os casos do cliente anterior não podem aparecer nem por um instante para o próximo.
  return known?.sessionId === sessionId ? known.cases : [];
}

/** Em uma linha: quantos são e, do mais recente, o que é, o número e em que pé está. */
function SupportCases({ cases }: { cases: SupportCase[] }) {
  const t = useTranslations("my_data");
  const [latest] = cases;
  if (!latest) return null;
  return (
    <p className="mt-1.5 text-sm text-ink-2">
      {t.rich("cases", {
        count: cases.length,
        kind: t(`case_kind.${latest.kind}`),
        status: t(`case_status.${latest.closed_at ? "closed" : "open"}`),
        number: () => (
          <span className="font-semibold">
            <Unbroken>{latest.protocol}</Unbroken>
          </span>
        ),
      })}
    </p>
  );
}

/** O que o banco guarda deste visitante, e as três coisas que ele pode fazer com isso. */
export function YourData({ session, pending, onReset, onDeleted }: YourDataProps) {
  const t = useTranslations("my_data");
  const locale = useLocale();
  const failureText = useFailureText();
  const deleteRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const cases = useSupportCases(session);
  const { account, session_id: sessionId, user_name: name } = session;

  if (!account || !sessionId) return null;

  const waiting = busy || pending;

  const run = async (action: () => Promise<void>) => {
    if (waiting) return;
    setBusy(true);
    setNotice(null);
    try {
      await action();
    } catch (error) {
      setNotice(failureText(describeFailure(error)));
    } finally {
      setBusy(false);
    }
  };

  const download = () =>
    run(async () => {
      const data = await accountApi.exportData(sessionId, { locale });
      if (data === null) setNotice(t("not_found"));
      else saveJson(exportFor(data), t("file_name"));
    });

  const erase = () =>
    run(async () => {
      await accountApi.deleteData(sessionId, { locale });
      setConfirming(false);
      await onDeleted();
    });

  return (
    <section className="pb-6">
      <div className="px-5 pb-3 md:px-6">
        <p className="text-ink-2 [overflow-wrap:anywhere]">
          {account === "sandbox" && name ? t("sandbox", { name }) : t("signup")}
        </p>
        <SupportCases cases={cases} />
      </div>
      <ul role="list">
        <li>
          <SheetRow aria-disabled={waiting} onClick={download}>
            {t("download")}
          </SheetRow>
        </li>
        {account === "sandbox" && (
          <li>
            <SheetRow aria-disabled={waiting} onClick={() => !waiting && onReset()}>
              {t("reset")}
            </SheetRow>
          </li>
        )}
        <li>
          <SheetRow
            ref={deleteRef}
            aria-disabled={waiting}
            aria-expanded={confirming}
            onClick={() => !waiting && setConfirming(true)}
          >
            {t("delete")}
          </SheetRow>
        </li>
      </ul>
      {confirming && (
        <ConfirmDelete
          busy={waiting}
          onConfirm={erase}
          onKeep={() => {
            if (waiting) return;
            setConfirming(false);
            deleteRef.current?.focus();
          }}
        />
      )}
      {notice && (
        <p role="alert" className="px-5 pt-2 font-semibold text-fail md:px-6">
          {notice}
        </p>
      )}
    </section>
  );
}
