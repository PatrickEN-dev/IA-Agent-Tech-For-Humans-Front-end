"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

/**
 * Uma falha de renderização mostra uma saída, em vez da tela branca de erro do Next.
 *
 * O botão recarrega a página, e não só redesenha (`retry`): a conversa em memória pode ser a
 * causa da falha, e a recarga a busca de novo no servidor.
 */
export default function ErrorScreen() {
  const t = useTranslations("crash");
  return (
    <main className="grid min-h-[100dvh] place-items-center px-6">
      <div className="max-w-md rounded border border-line bg-surface p-6" role="alert">
        <h1 className="text-lg font-semibold text-ink">{t("title")}</h1>
        <p className="mb-4 mt-1 text-sm text-ink-muted">{t("text")}</p>
        <Button onClick={() => window.location.reload()}>{t("retry")}</Button>
      </div>
    </main>
  );
}
