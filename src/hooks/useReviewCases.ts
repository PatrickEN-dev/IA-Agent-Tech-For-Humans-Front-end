import { useCallback, useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { describeFailure, type Failure } from "@/lib/conversation/failure";
import { reviewApi, reviewErrorCode } from "@/services/people.service";
import type { ReviewCase, ReviewCaseRequest, ReviewErrorCode } from "@/types/api";

type Listing =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "failed"; failure: Failure }
  | { status: "ready"; cases: ReviewCase[] };

export type DecideResult =
  | { ok: true }
  | { ok: false; code: ReviewErrorCode | null; failure: Failure };

/** A fila do analista: os casos em aberto e os que esta pessoa acabou de decidir. */
export function useReviewCases(sessionId: string) {
  const locale = useLocale();
  const [listing, setListing] = useState<Listing>({ status: "loading" });

  const load = useCallback(
    () =>
      reviewApi.listCases(sessionId, { locale }).then(
        (cases) => setListing(cases ? { status: "ready", cases } : { status: "unavailable" }),
        (error: unknown) => setListing({ status: "failed", failure: describeFailure(error) })
      ),
    [sessionId, locale]
  );

  useEffect(() => {
    void load();
  }, [load]);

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

  return { listing, reload: load, decide };
}
