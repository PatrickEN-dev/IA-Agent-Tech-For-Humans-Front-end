"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useTranslations, type Locale } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { GITHUB } from "@/components/site/links";
import { ExternalLink, PageLink } from "@/components/site/ProjectLinks";
import { BrandSymbol } from "@/components/ui/BrandSymbol";
import { Bubble, Stamp } from "@/components/ui/Bubble";
import { Button, buttonVariants } from "@/components/ui/Button";
import { useArrivalFocus } from "@/hooks/useArrivalFocus";
import { useFocusHandover } from "@/hooks/useFocusHandover";
import { Link } from "@/i18n/navigation";
import type { ConversationState } from "@/lib/conversation/state";
import { personaFor, type SceneId } from "@/lib/scenarios";
import { scenePath } from "@/lib/scenes/url";

/** Os exemplos da primeira tela, na ordem dela. O do custo fica em "Sobre o projeto". */
const SCENES = ["denial", "review", "trick"] as const satisfies readonly SceneId[];

/** Ctrl, Cmd, Shift ou Alt no clique: o visitante quer outra aba, e quem cuida disso é o navegador. */
const wantsAnotherTab = (event: MouseEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

/** Segundos desde o começo da espera. Só conta o que passou: quanto falta ninguém sabe. */
function Elapsed({ since }: { since: number }) {
  const t = useTranslations("entry.wake");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.round((now - since) / 1000));
  return (
    <span className="mt-1 block text-note tabular-nums text-ink-2" aria-hidden="true">
      {t("elapsed", { seconds })}
    </span>
  );
}

/** O servidor não abriu a conversa, não mandou os clientes ou recusou a entrada. */
function FailureBubble({ chat, onRetry }: { chat: ConversationState; onRetry: () => void }) {
  const t = useTranslations("entry");
  const tErrors = useTranslations("errors");
  const tConversation = useTranslations("conversation");
  const failureText = useFailureText();
  const ref = useRef<HTMLDivElement>(null);
  useFocusHandover(ref);
  const { phase, demoStatus, failure } = chat;
  const cannotOpen = phase === "failed";

  return (
    <div ref={ref} role="alert" className="flex flex-col">
      <Bubble first>
        <p>
          <span className="font-semibold text-fail">
            {cannotOpen && `${tErrors("init")} `}
            {failure ? failureText(failure) : t("explore.missing")}
          </span>
          {cannotOpen && (
            <span className="mt-1 block">
              {t.rich("wake.meanwhile", {
                how: (text) => <PageLink href="/how-it-works">{text}</PageLink>,
                code: (text) => <ExternalLink href={GITHUB.front}>{text}</ExternalLink>,
              })}
            </span>
          )}
        </p>
        {(cannotOpen || demoStatus === "failed") && (
          <Button variant="secondary" onClick={onRetry} className="mb-1 mt-2.5 min-h-10">
            {tConversation("try_again")}
          </Button>
        )}
      </Bubble>
    </div>
  );
}

function Suggestions({ children }: { children: ReactNode }) {
  const t = useTranslations("entry");
  return (
    <ul aria-label={t("scenes")} className="mt-3.5 flex flex-col items-end gap-2">
      {children}
    </ul>
  );
}

interface OpeningProps {
  chat: ConversationState;
  /** Ninguém entrou nem escreveu ainda. */
  atTheDoor: boolean;
  /** A primeira fala do cliente: a sugestão que ele tocou, ou o que escreveu com o servidor dormindo. */
  said: string | null;
  /** Quando ele escolheu. `null` para um texto que ainda espera o servidor. */
  saidAt: Date | null;
  /** O idioma da fala, se foi a tela que a escreveu. */
  saidIn?: Locale;
  onScene: (id: SceneId) => void;
  onPick: () => void;
  onRetry: () => void;
}

/**
 * O começo da conversa: o banco cumprimenta, e as respostas possíveis já estão do lado do cliente.
 *
 * Não depende do servidor, que pode levar mais de meio minuto para acordar. Sai pronto no HTML, e o que
 * for escolhido nesse tempo vira um balão com relógio, que segue sozinho depois (ver SceneRunner).
 */
export function Opening({
  chat,
  atTheDoor,
  said,
  saidAt,
  saidIn,
  onScene,
  onPick,
  onRetry,
}: OpeningProps) {
  const t = useTranslations("entry");
  const { phase, demo, demoStatus, ended, failure, pending, slow, waitingSince } = chat;

  const isAwake = phase === "ready" && demoStatus === "ready";
  const hasFailed =
    atTheDoor && !pending && (failure !== null || phase === "failed" || demoStatus === "failed");

  // Quem encerrou um atendimento ou tocou uma sugestão usou um botão que sumiu, e o foco caiu no <body>. Na
  // primeira visita ninguém perdeu nada, e o foco fica onde o navegador o deixou.
  const helloRef = useRef<HTMLDivElement>(null);
  const hasMoved = ended > 0 || said !== null || hasFailed;
  useEffect(() => {
    if (!hasMoved || document.activeElement !== document.body) return;
    helloRef.current?.focus({ preventScroll: true });
  }, [ended, hasMoved, hasFailed]);
  useArrivalFocus(() => helloRef.current);

  // Quem ouviu que o servidor estava acordando precisa ouvir também que ele acordou.
  const [waited, setWaited] = useState(false);
  if (slow && !isAwake && !waited) setWaited(true);

  // Um roteiro sem o seu cliente terminaria em nada: ele some, em vez de falhar no clique.
  const scenes = SCENES.filter((id) => demoStatus !== "ready" || personaFor(id, demo.personas));

  return (
    <div className="flex flex-col">
      <p role="status" className="sr-only">
        {waited && isAwake && t("wake.ready")}
      </p>
      {atTheDoor && !said && (
        <div className="flex flex-col items-center px-3 pb-7 pt-3 text-center text-md text-ink-2 max-md:[@media(max-height:44rem)]:pb-3 max-md:[@media(max-height:44rem)]:pt-0">
          <BrandSymbol className="h-[3.75rem] w-auto text-ink max-md:[@media(max-height:44rem)]:h-10 max-md:[@media(max-height:38rem)]:hidden short:hidden" />
          <h2 className="mt-3.5 text-3xl font-semibold text-ink max-md:[@media(max-height:44rem)]:mt-1.5 max-md:[@media(max-height:44rem)]:text-xl max-md:[@media(max-height:38rem)]:hidden short:hidden">
            Cimbre
          </h2>
          <p className="mt-1 max-md:[@media(max-height:44rem)]:hidden short:hidden">{t("about")}</p>
          <p className="mt-0.5">{t("fictional")}</p>
        </div>
      )}
      <Bubble
        ref={helloRef}
        first
        tabIndex={-1}
        data-hello
        className="focus-visible:outline-none"
      >
        <p>
          {t("hello")}
          <Stamp time={saidAt} />
        </p>
      </Bubble>

      {said ? (
        <Bubble from="customer" first lang={saidIn} className="mt-3 animate-rise">
          <p className="whitespace-pre-wrap">
            {said}
            {!hasFailed && <Stamp time={saidAt} status={atTheDoor ? "sending" : "sent"} />}
          </p>
        </Bubble>
      ) : null}
      {said && atTheDoor && !hasFailed && slow && waitingSince !== null && !isAwake && (
        <Bubble first className="mt-3 animate-rise">
          <p>
            {t("wake.text")} <Elapsed since={waitingSince} />
          </p>
        </Bubble>
      )}
      {hasFailed && (
        <div className="mt-3">
          <FailureBubble chat={chat} onRetry={onRetry} />
        </div>
      )}

      {atTheDoor && (!said || hasFailed) && (
        <Suggestions>
          {scenes.map((id) => (
            <li key={id}>
              {/* Um link de verdade: o HTML chega antes do código, e em um 4G lento um botão ficava uns dois
                  segundos sem ninguém para ouvir o clique. */}
              <Link
                href={scenePath(id)}
                prefetch={false}
                onClick={(event) => {
                  if (wantsAnotherTab(event)) return;
                  event.preventDefault();
                  onScene(id);
                }}
                className={buttonVariants({ variant: "reply" })}
              >
                {t(`say.${id}`)}
              </Link>
            </li>
          ))}
          <li>
            <Button variant="reply" onClick={onPick}>
              {t("say.pick")}
            </Button>
          </li>
        </Suggestions>
      )}
    </div>
  );
}
