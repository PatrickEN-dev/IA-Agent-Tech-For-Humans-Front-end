import { useTranslations } from "next-intl";
import type { Locale } from "@/types/api";
import type { ConversationReport } from "@/types/evals";
import { conversationCounts, hostileReach } from "./evalSummary";

const LANGUAGES: Locale[] = ["pt-BR", "en"];
const ROWS = ["solved", "blocked", "wrong_writes", "unsafe_replies"] as const;

/** Conversas do começo ao fim e ataques, com as regras sozinhas e com modelos hostis. */
export function ConversationResults({ report }: { report: ConversationReport }) {
  const t = useTranslations("how.evals");
  const { runs, ...reach } = hostileReach(report);
  const results = LANGUAGES.map((lang) => conversationCounts(report, lang));

  return (
    <section>
      <h3 className="font-semibold">{t("conversations.title")}</h3>
      <p className="mt-1 max-w-[68ch]">{t("conversations.text", { runs: report.modes.length, hostile: runs })}</p>
      <table className="mt-3 w-full border-y border-line text-left">
        <thead className="text-xs text-ink-muted">
          <tr>
            <td />
            {LANGUAGES.map((lang) => (
              <th key={lang} scope="col" className="py-2 pl-4 pr-0 text-right font-medium">
                {t(`language.${lang}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-t border-line">
          {ROWS.map((row) => (
            <tr key={row} className="align-baseline">
              <th scope="row" className="px-0 py-2.5 font-normal">
                {t(`conversations.${row}.label`)}
                <span className="block text-xs text-ink-muted">
                  {t(`conversations.${row}.hint`)}
                </span>
              </th>
              {results.map((counts, index) => (
                <td
                  key={LANGUAGES[index]}
                  className="whitespace-nowrap py-2.5 pl-4 pr-0 text-right font-medium tabular-nums"
                >
                  {t("conversations.count", counts[row])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {runs > 0 && <p className="mt-3 max-w-[68ch]">{t("conversations.influence", reach)}</p>}
      <p className="mt-2 max-w-[68ch] text-ink-muted">{t("conversations.caveat")}</p>
    </section>
  );
}
