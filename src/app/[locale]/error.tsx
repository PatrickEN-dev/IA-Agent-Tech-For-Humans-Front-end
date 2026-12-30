"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { FullPageNotice } from "@/components/ui/FullPageNotice";

/**
 * Uma falha de renderização mostra uma saída, em vez da tela branca de erro do Next.
 *
 * O botão recarrega a página, e não só redesenha (`retry`): a conversa em memória pode ser a
 * causa da falha, e a recarga a busca de novo no servidor.
 */
export default function ErrorScreen() {
  const t = useTranslations("crash");
  return (
    <FullPageNotice title={t("title")} text={t("text")} role="alert">
      <Button onClick={() => window.location.reload()}>{t("retry")}</Button>
    </FullPageNotice>
  );
}
