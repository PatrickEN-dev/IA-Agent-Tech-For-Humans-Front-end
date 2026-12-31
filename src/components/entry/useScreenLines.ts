import { useEffect, useState } from "react";
import { useLocale, useTranslations, type Locale, type Messages } from "next-intl";
import { isAtTheDoor, lastDecisionOf } from "@/lib/conversation/selectors";
import type { ConversationState } from "@/lib/conversation/state";
import { useMoney } from "@/lib/country/CountryProvider";
import { isFields } from "@/lib/fields";
import type { SceneId } from "@/lib/scenarios";
import type { SceneProgress } from "@/lib/scenes/runner";

type Note = keyof Messages["entry"]["note"];

/** O que o banco diz em cada passo de um roteiro e, por último, no fim dele. O resto a tela já mostra. */
const NOTES: Record<SceneId, readonly (Note | null)[]> = {
  denial: ["denial"],
  review: ["review"],
  cost: ["cost_rule", "cost_tool", "cost_model", "cost_end"],
  trick: ["trick", "trick_end"],
};

/** Como o visitante começou: a sugestão que tocou ou o cliente que escolheu. */
export interface FirstWords {
  text: string;
  at: string;
  /** Em que idioma foi dita: ela não muda quando o visitante troca o da tela. */
  locale: Locale;
}

export interface PlacedNote {
  key: string;
  /** Id da resposta que vem logo antes. */
  after: string;
  text: string;
  locale: Locale;
}

interface SavedLines {
  session: string;
  first: FirstWords | null;
  notes: PlacedNote[];
}

const LINES_KEY = "chat_lines";

const isFirstWords = (value: unknown): value is FirstWords =>
  isFields(value) &&
  [value.text, value.at, value.locale].every((field) => typeof field === "string");

const isPlacedNote = (value: unknown): value is PlacedNote =>
  isFields(value) &&
  [value.key, value.after, value.text, value.locale].every((field) => typeof field === "string");

/** O que está guardado no navegador pode ser de outra versão do app. */
function readLines(): SavedLines | null {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(LINES_KEY) ?? "null");
    if (!isFields(saved) || typeof saved.session !== "string" || !Array.isArray(saved.notes)) {
      return null;
    }
    const { session, first, notes } = saved;
    return { session, first: isFirstWords(first) ? first : null, notes: notes.filter(isPlacedNote) };
  } catch {
    return null;
  }
}

function writeLines(lines: SavedLines | null): void {
  try {
    if (lines) sessionStorage.setItem(LINES_KEY, JSON.stringify(lines));
    else sessionStorage.removeItem(LINES_KEY);
  } catch {
    // Sem armazenamento a recarga mantém a conversa e perde só estas falas.
  }
}

/**
 * As falas que são da tela, e não do servidor: a primeira do visitante e as de um roteiro.
 *
 * O servidor só recebe a entrada como um cliente, e não sabe que há um roteiro. Uma vez ditas, elas ficam onde
 * estão, também depois de uma recarga, de uma troca de idioma e da ida à mesa de crédito.
 */
export function useScreenLines(
  chat: ConversationState,
  progress: SceneProgress | null,
  startingLimit: number | null
) {
  const t = useTranslations("entry.note");
  const locale = useLocale();
  const money = useMoney();
  const { phase, session, messages, ended, failure } = chat;
  const { session_id: sessionId, authenticated, user_name: name } = session;

  const [saved, setSaved] = useState(readLines);
  // `ended` diz a que conversa cada fala pertence, e muda quando uma acaba. São duas enquanto alguém troca de
  // cliente: a da conversa aberta e a da que está para abrir.
  const [spoken, setSpoken] = useState<(FirstWords & { ended: number })[]>([]);
  const [notes, setNotes] = useState<PlacedNote[]>(saved?.notes ?? []);

  if (saved && phase === "ready") {
    setSaved(null);
    if (saved.first && saved.session === sessionId) setSpoken([{ ...saved.first, ended }]);
  }
  // A entrada falhou: a fala que a pedia não vale para a próxima conversa.
  if (failure && spoken.some((line) => line.ended > ended)) {
    setSpoken(spoken.filter((line) => line.ended <= ended));
  }
  const first = spoken.find((line) => line.ended === ended) ?? null;

  const note = progress && !progress.blocked ? NOTES[progress.id][progress.index] : null;
  const key = `${progress?.id} ${progress?.index}`;
  const place = messages.findIndex(({ id }) => id === progress?.after);
  const isSaid = notes.some(
    (other) => other.key === key && messages.some(({ id }) => id === other.after)
  );
  // O limite daquela hora: na recarga, um aumento de depois já está na conversa.
  const limit = lastDecisionOf(messages.slice(0, place + 1))?.limit_after ?? startingLimit;
  if (note && place >= 0 && !isSaid && authenticated && name && (note !== "trick_end" || limit !== null)) {
    const text = t(note, { name, limit: money(limit ?? 0) });
    setNotes([
      ...notes.filter((other) => other.key !== key),
      { key, after: messages[place].id, text, locale },
    ]);
  }

  useEffect(() => {
    if (phase !== "ready") return;
    // As notas do cliente anterior não vão para os dados do próximo.
    const own = notes.filter(({ after }) => messages.some(({ id }) => id === after));
    const lines = { session: sessionId ?? "", first, notes: own };
    writeLines(authenticated && sessionId ? lines : null);
  }, [phase, authenticated, sessionId, first, notes, messages]);

  return {
    first,
    notes,
    say(text: string) {
      // Entrar com outra conversa aberta encerra a de agora.
      const conversation = ended + (isAtTheDoor(chat) ? 0 : 1);
      const line = { text, at: new Date().toISOString(), locale, ended: conversation };
      setSpoken([...spoken.filter((other) => other.ended !== conversation), line]);
    },
    /** O visitante seguiu por outro caminho antes de a escolha dele valer. */
    forget() {
      setSpoken([]);
      setNotes([]);
      // Já, e não quando a próxima conversa abrir: com o servidor dormindo isso demora.
      writeLines(null);
    },
  };
}
