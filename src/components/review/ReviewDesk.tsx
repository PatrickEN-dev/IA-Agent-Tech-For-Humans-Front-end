"use client";

import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { Button } from "@/components/ui/Button";
import { useChat } from "@/hooks/useChat";
import { useReviewCases } from "@/hooks/useReviewCases";
import { useRouter } from "@/i18n/navigation";
import type { Failure } from "@/lib/conversation/failure";
import { CaseQueue } from "./CaseQueue";
import { CaseView } from "./CaseView";
import { EmptyQueue } from "./EmptyQueue";
import { ReviewHeader } from "./ReviewHeader";

function Loading() {
  const t = useTranslations("review");
  return (
    <p role="status" className="flex items-center gap-2 py-6 text-sm text-ink-muted">
      <Loader2 size={16} className="animate-spin" aria-hidden="true" />
      {t("loading")}
    </p>
  );
}

function LoadFailure({ failure, onRetry }: { failure: Failure; onRetry: () => void }) {
  const t = useTranslations("conversation");
  const failureText = useFailureText();
  return (
    <div className="max-w-2xl rounded border border-danger/40 bg-danger-tint p-4" role="alert">
      <p className="text-sm text-danger">{failureText(failure)}</p>
      <Button variant="secondary" onClick={onRetry} className="mt-3 h-11">
        {t("try_again")}
      </Button>
    </div>
  );
}

function Unavailable() {
  const t = useTranslations("review.unavailable");
  return (
    <section className="max-w-2xl rounded border border-line bg-surface px-4 py-5 md:px-6">
      <h2 className="text-base font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-muted">{t("text")}</p>
    </section>
  );
}

function Desk({
  sessionId,
  empty,
  onDecided,
}: {
  sessionId: string;
  empty: ReactNode;
  onDecided: () => void;
}) {
  const { listing, reload, decide } = useReviewCases(sessionId);
  const [chosen, setChosen] = useState<string | null>(null);

  if (listing.status === "loading") return <Loading />;
  if (listing.status === "unavailable") return <Unavailable />;
  if (listing.status === "failed") {
    return <LoadFailure failure={listing.failure} onRetry={() => void reload()} />;
  }

  const { cases } = listing;
  const selected = cases.find((item) => item.protocol === chosen) ?? cases[0];
  if (!selected) return empty;

  return (
    <div className="grid items-start gap-4 md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-5">
      <CaseQueue cases={cases} selected={selected.protocol} onSelect={setChosen} />
      <CaseView
        key={selected.protocol}
        item={selected}
        onDecide={async (request) => {
          const result = await decide(selected.protocol, request);
          if (result.ok) onDecided();
          return result;
        }}
      />
    </div>
  );
}

/** A mesa do analista: a outra ponta da mesma conversa, vista por quem decide. */
export function ReviewDesk() {
  const t = useTranslations("review");
  const router = useRouter();
  const chat = useChat();
  const { phase, session, demo, pending, failure } = chat.state;

  const empty = (
    <EmptyQueue
      persona={demo.personas.find((persona) => persona.goal_code === "review") ?? null}
      signedIn={session.authenticated}
      pending={pending}
      onStart={(personaId, request) => {
        void chat.loginAndAsk(personaId, request);
        router.push("/");
      }}
    />
  );

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <ReviewHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 md:py-6">
        <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">{t("heading")}</h1>
        {phase === "failed" && failure ? (
          <LoadFailure failure={failure} onRetry={chat.retryOpening} />
        ) : phase !== "ready" ? (
          <Loading />
        ) : session.authenticated && session.session_id ? (
          <Desk
            key={session.session_id}
            sessionId={session.session_id}
            empty={empty}
            onDecided={() => void chat.refresh()}
          />
        ) : (
          empty
        )}
      </main>
    </div>
  );
}
