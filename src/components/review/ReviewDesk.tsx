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

function Heading() {
  const t = useTranslations("review");
  return <h1 className="text-4xl font-semibold md:text-6xl">{t("heading")}</h1>;
}

/** A página enquanto não há pedido aberto. */
function Plain({ children }: { children: ReactNode }) {
  return (
    <div className="px-gutter pb-16 pt-2">
      <Heading />
      <div className="mt-6 max-w-[36rem]">{children}</div>
    </div>
  );
}

function Loading({ slow }: { slow?: boolean }) {
  const t = useTranslations("review");
  const tConversation = useTranslations("conversation");
  return (
    <Plain>
      <div role="status">
        <p className="flex items-center gap-2.5">
          <Loader2 size={20} className="shrink-0 animate-spin" aria-hidden="true" />
          {t("loading")}
        </p>
        {slow && <p className="mt-2 text-ink-2">{tConversation("waking_up")}</p>}
      </div>
    </Plain>
  );
}

function Problem({ text, action, onAct }: { text: string; action: string; onAct: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusHandover(ref);
  return (
    <Plain>
      <div ref={ref} role="alert">
        <p className="font-semibold text-fail">{text}</p>
        <Button variant="secondary" onClick={onAct} className="mt-4">
          {action}
        </Button>
      </div>
    </Plain>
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
    <Plain>
      <h2 className="text-xl font-semibold">{t("title")}</h2>
      <p className="mt-1">{t("text")}</p>
    </Plain>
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
  const t = useTranslations("review");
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
    <div className="px-gutter pb-16 pt-2">
      <Heading />
      {/* A mesma pessoa pede e decide, e um banco de verdade não funciona assim. */}
      <p className="mt-2 max-w-[44rem] text-ink-2">{t("banner")}</p>
      {/* A coluna da fila cresce com a letra, até caber um valor em uma linha. */}
      <div className="mt-6 grid grid-cols-1 gap-6 min-[1100px]:grid-cols-[16rem_minmax(0,1fr)] min-[1100px]:items-start">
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
    </div>
  );
}

/** A mesa do analista: a outra ponta da mesma conversa, vista por quem decide. */
export function ReviewDesk() {
  const router = useRouter();
  const chat = useChat();
  const { phase, session, demo, pending, slow, failure } = chat.state;

  const empty = (
    <Plain>
      <EmptyQueue
        persona={personaFor("review", demo.personas) ?? null}
        signedIn={session.authenticated}
        pending={pending}
        onStart={(personaId, request) => {
          void chat.loginAndAsk(personaId, request);
          router.push("/");
        }}
      />
    </Plain>
  );

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <SiteHeader current="desk" />
      <main className="flex flex-1 flex-col">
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
