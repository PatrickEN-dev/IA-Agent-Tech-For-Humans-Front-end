import { useEffect, useEffectEvent, useState } from "react";
import { useLocale } from "next-intl";
import { describeFailure, type Failure } from "@/lib/conversation/failure";
import { reviewApi, reviewErrorCode } from "@/services/people.service";
import type { ReviewCase, ReviewCaseRequest, ReviewErrorCode } from "@/types/api";

type Listing =
  | { status: "loading" }
  /** O servidor não tem a mesa: ela só existe no modo de demonstração. */
  | { status: "unavailable" }
  /** A sessão acabou no servidor, e os casos dela com ela. */
  | { status: "ended" }
  | { status: "failed"; failure: Failure }
  | { status: "ready"; cases: ReviewCase[] };

export type DecideResult =
  | { ok: true }
  | { ok: false; code: ReviewErrorCode | null; failure: Failure };

/**
 * A fila do analista: os casos em aberto e os que esta pessoa acabou de decidir.
 *
 * A mesa responde 404 em dois casos bem diferentes, e `sessionExists` é quem os separa.
 */
export function useReviewCases(sessionId: string, sessionExists: () => Promise<boolean>) {
  const locale = useLocale();
  const [listing, setListing] = useState<Listing>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const askSession = useEffectEvent(sessionExists);

  useEffect(() => {
    let current = true;
    const load = async (): Promise<Listing> => {
      try {
        const cases = await reviewApi.listCases(sessionId, { locale });
        if (cases) return { status: "ready", cases };
        return { status: (await askSession()) ? "unavailable" : "ended" };
      } catch (error) {
        return { status: "failed", failure: describeFailure(error) };
      }
    };
    void load().then((loaded) => {
      if (current) setListing(loaded);
    });
    return () => {
      current = false;
    };
  }, [sessionId, locale, attempt]);

  const reload = () => {
    setListing({ status: "loading" });
    setAttempt((count) => count + 1);
  };

  const decide = async (protocol: string, request: ReviewCaseRequest): Promise<DecideResult> => {
    try {
      const decided = await reviewApi.decide(sessionId, protocol, request, { locale });
      setListing((current) =>
        current.status === "ready"
          ? {
              status: "ready",
              cases: current.cases.map((item) => (item.protocol === protocol ? decided : item)),
            }
          : current
      );
      return { ok: true };
    } catch (error) {
      return { ok: false, code: reviewErrorCode(error), failure: describeFailure(error) };
    }
  };

  return { listing, reload, decide };
}
