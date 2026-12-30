"use client";

import { useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/Button";
import { useChat } from "@/hooks/useChat";
import { useFocusHandover } from "@/hooks/useFocusHandover";
import { useReviewCases } from "@/hooks/useReviewCases";
import { useRouter } from "@/i18n/navigation";
import type { Failure } from "@/lib/conversation/failure";
import { personaFor } from "@/lib/scenarios";
import { CaseQueue } from "./CaseQueue";
import { CaseView } from "./CaseView";
import { EmptyQueue } from "./EmptyQueue";
import { RoleNotice } from "./RoleNotice";

function Loading({ slow }: { slow?: boolean }) {
  const t = useTranslations("review");
  const tConversation = useTranslations("conversation");
  return (
    <div role="status" className="py-6 text-sm text-ink-muted">
      <p className="flex items-center gap-2">
        <Loader2 size={16} className="animate-spin" aria-hidden="true" />
        {t("loading")}
      </p>
      {slow && <p className="mt-2 max-w-md">{tConversation("waking_up")}</p>}
    </div>
  );
}

function Problem({ text, action, onAct }: { text: string; action: string; onAct: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusHandover(ref);
  return (
    <div
      ref={ref}
      className="max-w-2xl rounded border border-danger/40 bg-danger-tint p-4"
      role="alert"
    >
      <p className="text-sm text-danger">{text}</p>
      <Button variant="secondary" onClick={onAct} className="mt-3 h-11">
        {action}
      </Button>
    </div>
  );
}

function LoadFailure({ failure, onRetry }: { failure: Failure; onRetry: () => void }) {
  const t = useTranslations("conversation");
  return <Problem text={useFailureText()(failure)} action={t("try_again")} onAct={onRetry} />;
}

function SessionEnded({ onStartOver }: { onStartOver: () => void }) {
  const tErrors = useTranslations("errors");
  const tEnd = useTranslations("end");
  return (
    <Problem text={tErrors("session_ended")} action={tEnd("start_over")} onAct={onStartOver} />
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

interface DeskProps {
  sessionId: string;
  empty: ReactNode;
  /** Traz para a conversa o que mudou no servidor. Devolve `false` se a sessão acabou lá. */
  refresh: () => Promise<boolean>;
  onStartOver: () => void;
}

function Desk({ sessionId, empty, refresh, onStartOver }: DeskProps) {
  const { listing, reload, decide } = useReviewCases(sessionId, refresh);
  const [chosen, setChosen] = useState<string | null>(null);

  if (listing.status === "loading") return <Loading />;
  if (listing.status === "unavailable") return <Unavailable />;
  if (listing.status === "ended") return <SessionEnded onStartOver={onStartOver} />;
  if (listing.status === "failed") {
    return <LoadFailure failure={listing.failure} onRetry={reload} />;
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
          // Mesmo se falhou: a decisão pode ter sido gravada e só a resposta ter se perdido.
          void refresh();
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
  const { phase, session, demo, pending, slow, failure } = chat.state;

  const empty = (
    <EmptyQueue
      persona={personaFor("review", demo.personas) ?? null}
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
      <SiteHeader current="desk">
        <RoleNotice />
      </SiteHeader>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 md:py-6">
        <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">{t("heading")}</h1>
        {phase === "failed" && failure ? (
          <LoadFailure failure={failure} onRetry={chat.retryOpening} />
        ) : phase !== "ready" ? (
          <Loading slow={slow} />
        ) : session.authenticated && session.session_id ? (
          <Desk
            key={session.session_id}
            sessionId={session.session_id}
            empty={empty}
            refresh={chat.refresh}
            onStartOver={() => void chat.startAfresh()}
          />
        ) : (
          empty
        )}
      </main>
      <SiteFooter current="desk" />
    </div>
  );
}
