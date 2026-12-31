import { useTranslations } from "next-intl";
import type { Locale } from "@/types/api";
import type { ConversationReport } from "@/types/evals";
import { conversationCounts, hostileReach } from "./evalSummary";
import { Text } from "./Section";

const LANGUAGES: Locale[] = ["pt-BR", "en"];
const ROWS = ["solved", "blocked", "wrong_writes", "unsafe_replies"] as const;

/** No celular cada linha vira duas: o que se mede em cima, e os dois idiomas lado a lado embaixo. */
const ROW = "max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-4";

/**
 * Conversas do começo ao fim e ataques, com as regras sozinhas e com modelos hostis.
 *
 * Os papéis estão escritos porque um `display` diferente faz alguns navegadores esquecerem que isto é
 * uma tabela.
 */
export function ConversationResults({ report }: { report: ConversationReport }) {
  const t = useTranslations("how.evals");
  const { runs, ...reach } = hostileReach(report);
  const results = LANGUAGES.map((lang) => conversationCounts(report, lang));

  return (
    <section>
      <h3 className="mb-1 text-2xl font-bold">{t("conversations.title")}</h3>
      <Text>{t("conversations.text", { runs: report.modes.length, hostile: runs })}</Text>
      <table role="table" className="mt-4 w-full text-left max-sm:block">
        <thead role="rowgroup" className="max-sm:block">
          <tr role="row" className={`border-b-2 border-ink ${ROW}`}>
            <td role="cell" className="max-sm:hidden" />
            {LANGUAGES.map((lang) => (
              <th
                key={lang}
                role="columnheader"
                scope="col"
                className="p-0 pb-1.5 font-bold sm:pl-6 sm:text-right"
              >
                {t(`language.${lang}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-sm:block">
          {ROWS.map((row) => (
            <tr key={row} role="row" className={`border-b border-line align-baseline ${ROW}`}>
              <th
                role="rowheader"
                scope="row"
                className="px-0 pb-2.5 pt-2 font-normal max-sm:col-span-2 max-sm:pb-0"
              >
                {t(`conversations.${row}.label`)}
                <span className="block text-sm text-ink-2">{t(`conversations.${row}.hint`)}</span>
              </th>
              {results.map((counts, index) => (
                <td
                  key={LANGUAGES[index]}
                  role="cell"
                  className="p-0 font-semibold tabular-nums max-sm:pb-2 max-sm:pt-1 sm:whitespace-nowrap sm:pl-6 sm:text-right"
                >
                  {t("conversations.count", counts[row])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-6 space-y-3">
        {runs > 0 && <Text>{t("conversations.influence", reach)}</Text>}
        <Text>{t("conversations.caveat")}</Text>
      </div>
    </section>
  );
}
