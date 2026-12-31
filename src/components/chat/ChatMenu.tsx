"use client";

import { useLocale, useTranslations } from "next-intl";
import { RowText, SHEET_ROW, SheetRow } from "@/components/account/SheetRow";
import { Dialog } from "@/components/ui/Dialog";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { toggleTheme } from "@/lib/theme";

interface ChatMenuProps {
  /** Há alguém dentro: dá para trocar de cliente, ver os dados dele e encerrar. */
  hasCustomer: boolean;
  /** Os dados são deste visitante, e dá para baixar ou apagar. */
  hasData: boolean;
  /** Abre outra janela no lugar desta. Aqui e em `onEnd`, quem chama fecha o menu. */
  onOpen: (sheet: "pick" | "data" | "about") => void;
  onEnd: () => void;
  onClose: () => void;
}

/**
 * O menu ⋮ da conversa. No celular é uma folha que sobe do rodapé. Em tela larga é pequeno e fica sob o botão, no
 * canto da janela da conversa (ver ChatContainer): as medidas são as dela, e o título só o leitor de tela ouve.
 */
export function ChatMenu({ hasCustomer, hasData, onOpen, onEnd, onClose }: ChatMenuProps) {
  const t = useTranslations("menu");
  const locale = useLocale();
  const pathname = usePathname();
  const other = routing.locales.find((known) => known !== locale)!;

  return (
    <Dialog
      title={t("title")}
      onClose={onClose}
      className="max-h-[86dvh] md:mb-0 md:ml-auto md:mr-[calc(max(0.875rem,(100vw-47.5rem)/2)+0.75rem)] md:mt-[5.25rem] md:max-h-[calc(100dvh-7rem)] md:w-[18.75rem] md:animate-fade-in md:rounded-bubble md:border md:border-line md:shadow-menu md:backdrop:bg-transparent md:short:mt-12 md:short:max-h-[calc(100dvh-3.5rem)] md:[&>header]:hidden"
      bodyClassName="md:py-2"
    >
      <ul role="list" className="max-md:pb-3 md:[&_:is(a,button)]:px-[18px]">
        <li>
          <SheetRow aria-haspopup="dialog" onClick={() => onOpen("pick")}>
            {t(hasCustomer ? "switch_customer" : "choose_customer")}
          </SheetRow>
        </li>
        <li>
          {/* Um link de verdade: abre em outra aba, e a conversa continua porque mora fora da página. O detalhe
              está no outro idioma, para quem não entende este. */}
          <Link href={pathname} locale={other} hrefLang={other} className={SHEET_ROW}>
            <RowText detail={<span lang={other}>{t("language_detail")}</span>}>{t("language")}</RowText>
          </Link>
        </li>
        <li>
          <SheetRow detail={t("theme_detail")} onClick={toggleTheme}>
            {t("theme")}
          </SheetRow>
        </li>
        {hasData && (
          <li>
            <SheetRow
              aria-haspopup="dialog"
              detail={t("data_detail")}
              onClick={() => onOpen("data")}
            >
              {t("data")}
            </SheetRow>
          </li>
        )}
        <li>
          <SheetRow
            aria-haspopup="dialog"
            detail={t("about_detail")}
            onClick={() => onOpen("about")}
          >
            {t("about")}
          </SheetRow>
        </li>
        {hasCustomer && (
          <li>
            <SheetRow onClick={onEnd}>{t("end")}</SheetRow>
          </li>
        )}
      </ul>
    </Dialog>
  );
}
