"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { describeFailure } from "@/lib/conversation/failure";
import type { SessionView } from "@/lib/conversation/store";
import { saveJson } from "@/lib/download";
import { accountApi } from "@/services/people.service";
import { PanelAction } from "./PanelAction";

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
      className="mt-1 scroll-mb-4 rounded border border-danger/40 bg-danger-tint px-3 py-2.5 focus:outline-none"
    >
      <p id={titleId} className="text-sm font-medium text-ink">
        {t("confirm_title")}
      </p>
      <p className="mt-0.5 text-xs leading-relaxed text-ink">{t("confirm_text")}</p>
      <div className="mt-2.5 flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          aria-disabled={busy}
          onClick={onConfirm}
          className="border-danger text-danger max-md:h-11"
        >
          {t("confirm")}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          aria-disabled={busy}
          onClick={onKeep}
          className="max-md:h-11"
        >
          {t("keep")}
        </Button>
      </div>
    </div>
  );
}

/** O lugar do botão que apagou: sem isto o foco se perderia junto com a seção. */
function Deleted() {
  const t = useTranslations("my_data");
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <p
      ref={ref}
      tabIndex={-1}
      className="border-b border-line px-4 py-3 text-sm text-ink focus:outline-none"
    >
      {t("deleted")}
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
  const [deleted, setDeleted] = useState(false);
  const { account, session_id: sessionId, user_name: name } = session;

  if (deleted && account) setDeleted(false);
  if (!account || !sessionId) return deleted ? <Deleted /> : null;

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
      else saveJson(data, t("file_name"));
    });

  const erase = () =>
    run(async () => {
      await accountApi.deleteData(sessionId, { locale });
      setConfirming(false);
      setDeleted(true);
      await onDeleted();
    });

  return (
    <section className="border-b border-line px-4 py-3">
      <h2 className="text-sm font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {account === "sandbox" && name ? t("sandbox", { name }) : t("signup")} {t("contents")}
      </p>
      <ul className="-mx-2 mt-1">
        {account === "sandbox" && (
          <li>
            <PanelAction aria-disabled={waiting} onClick={() => !waiting && onReset()}>
              {t("reset")}
            </PanelAction>
          </li>
        )}
        <li>
          <PanelAction aria-disabled={waiting} onClick={download}>
            {t("download")}
          </PanelAction>
        </li>
        <li>
          <PanelAction
            ref={deleteRef}
            aria-disabled={waiting}
            aria-expanded={confirming}
            onClick={() => !waiting && setConfirming(true)}
          >
            {t("delete")}
          </PanelAction>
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
        <p role="alert" className="mt-2 text-xs leading-relaxed text-danger">
          {notice}
        </p>
      )}
    </section>
  );
}
