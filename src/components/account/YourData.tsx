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
          disabled={busy}
          onClick={onConfirm}
          className="border-danger text-danger max-md:h-11"
        >
          {t("confirm")}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={onKeep}
          className="max-md:h-11"
        >
          {t("keep")}
        </Button>
      </div>
    </div>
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
  if (!account || !sessionId) {
    return deleted ? (
      <p role="status" className="border-b border-line px-4 py-3 text-sm text-ink">
        {t("deleted")}
      </p>
    ) : null;
  }

  const run = async (action: () => Promise<void>) => {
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
      if (data === null) setNotice(t("unavailable"));
      else saveJson(data, t("file_name"));
    });

  const erase = () =>
    run(async () => {
      await accountApi.deleteData(sessionId, { locale });
      setConfirming(false);
      setDeleted(true);
      await onDeleted();
    });

  const disabled = busy || pending;

  return (
    <section className="border-b border-line px-4 py-3">
      <h2 className="text-sm font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {account === "sandbox" && name ? t("sandbox", { name }) : t("signup")} {t("contents")}
      </p>
      <ul className="-mx-2 mt-1">
        {account === "sandbox" && (
          <li>
            <PanelAction disabled={disabled} onClick={onReset}>
              {t("reset")}
            </PanelAction>
          </li>
        )}
        <li>
          <PanelAction disabled={disabled} onClick={download}>
            {t("download")}
          </PanelAction>
        </li>
        <li>
          <PanelAction
            ref={deleteRef}
            disabled={disabled}
            aria-expanded={confirming}
            onClick={() => setConfirming(true)}
          >
            {t("delete")}
          </PanelAction>
        </li>
      </ul>
      {confirming && (
        <ConfirmDelete
          busy={disabled}
          onConfirm={erase}
          onKeep={() => {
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
