"use client";

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { LimitDrawing, LimitSwatch } from "@/components/credit/LimitBar";
import { ATTACKS } from "@/components/lab/attacks";
import { ProjectByline } from "@/components/site/ProjectLinks";
import { buttonVariants } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import type { ConversationState } from "@/lib/conversation/state";
import { useCountry, useMoney } from "@/lib/country/CountryProvider";
import {
  DENIAL_FIGURES,
  personaFor,
  REVIEW_REQUEST,
  SCENARIOS,
  type SceneId,
} from "@/lib/scenarios";
import { scenePath } from "@/lib/scenes/url";
import { cn } from "@/lib/utils";
import type { Country } from "@/types/api";
import { Explore } from "./Explore";
import { WakeNotice } from "./WakeNotice";

/** A ordem da tela. `guard` não é uma conversa: é o laboratório da página "Como funciona". */
const ROWS = ["denial", "review", "guard", "cost"] as const satisfies readonly (SceneId | "guard")[];

/** Ctrl, Cmd, Shift ou Alt no clique: o visitante quer outra aba, e quem cuida disso é o navegador. */
const wantsAnotherTab = (event: MouseEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

interface SceneProps {
  title: string;
  text: string;
  /**
   * Todo roteiro é um link, também os que só mudam a conversa. O HTML chega antes do código, e em um 4G
   * lento um botão ficava uns dois segundos sem ninguém para ouvir o clique. O link funciona sozinho.
   */
  href: string;
  disabled?: boolean;
  /** Com o app pronto, o que o clique faz no lugar de abrir o endereço. */
  onClick?: () => void;
  /** Só no escolhido: em que pé ele está. */
  status?: string;
}

/**
 * O link de um roteiro. O ::after estica o alvo, e o contorno do foco, sobre o bloco inteiro: o clique vale
 * em qualquer ponto, e o leitor de tela ouve só o nome, com a explicação depois.
 */
function SceneLink({
  scene: { href, disabled, onClick },
  className,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "onClick" | "prefetch"> & {
  scene: SceneProps;
}) {
  return (
    <Link
      {...props}
      href={href}
      // Buscar de antemão a tela em que o visitante já está só gastaria a rede dele.
      prefetch={onClick ? false : undefined}
      aria-disabled={disabled}
      onClick={(event) => {
        if (!onClick || wantsAnotherTab(event)) return;
        event.preventDefault();
        if (!disabled) onClick();
      }}
      className={cn(
        "after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-[3px] focus-visible:after:outline-offset-[-3px] focus-visible:after:outline-pen",
        className
      )}
    />
  );
}

function About({
  id,
  scene: { text, status },
  className,
}: {
  id: string;
  scene: SceneProps;
  className?: string;
}) {
  return (
    <div id={id} className={cn("text-pretty", className)}>
      <p>{text}</p>
      {status && (
        <p className="mt-1.5 flex items-center gap-2 font-semibold text-ink">
          <Loader2 size={18} className="shrink-0 animate-spin" aria-hidden="true" />
          {status}
        </p>
      )}
    </div>
  );
}

/** Por onde começar: uma folha do banco, com o pedido na régua do limite e o único botão cheio da tela. */
function Slip(scene: SceneProps) {
  const t = useTranslations("entry");
  const descriptionId = useId();
  const money = useMoney();
  const figures = DENIAL_FIGURES[useCountry()];

  return (
    <li className="paper hang relative pb-5 pt-5 md:pb-[22px] md:short:pb-4 md:short:pt-3.5">
      <h3 className="text-2xl font-bold [word-spacing:0]">{scene.title}</h3>
      <About id={descriptionId} scene={scene} className="mt-0.5" />
      {/* Com o celular deitado a régua e os valores empurravam o botão para fora da tela. */}
      <LimitDrawing {...figures} reviewLimit={null} className="mt-3 md:short:hidden" />
      <div className="mt-2.5 flex flex-wrap items-end justify-between gap-x-7 gap-y-4">
        <dl className="flex flex-wrap gap-x-[22px] gap-y-2 min-[375px]:max-md:w-full min-[375px]:max-md:justify-between min-[375px]:max-md:gap-x-2 min-[1200px]:gap-x-[30px] md:short:hidden">
          {(["requested", "limit", "ceiling"] as const).map((figure) => (
            <div key={figure}>
              <dt className="flex items-center gap-1.5 text-sm">
                <LimitSwatch of={figure} />
                <span className="text-ink-2">
                  {t(figure === "requested" ? "figure.asks_for" : `column.${figure}`)}
                </span>
              </dt>
              <dd
                className={cn(
                  "whitespace-nowrap text-2xl font-bold tabular-nums max-md:text-[1.1875rem]",
                  figure === "requested" && "text-pen"
                )}
              >
                {money(figures[figure])}
              </dd>
            </div>
          ))}
        </dl>
        <SceneLink
          scene={scene}
          aria-describedby={descriptionId}
          className={cn(buttonVariants(), "min-w-28 max-md:w-full")}
        >
          {t("start")}
          <span className="sr-only">{`: ${scene.title}`}</span>
        </SceneLink>
      </div>
    </li>
  );
}

/** Um roteiro solto na mesa: o nome, o que se vai ver e um número que diz o tamanho dele. */
function Row({ figure, ...scene }: SceneProps & { figure: ReactNode }) {
  const descriptionId = useId();
  return (
    <li className="hang relative flex flex-wrap justify-between gap-x-6 py-[11px] text-lg hover:bg-quiet md:pb-[9px] md:pt-2">
      {/* Com a letra muito aumentada os dois não cabem em uma linha, e o número desce inteiro. */}
      <div className="min-w-0 flex-[1_1_8em]">
        <SceneLink
          scene={scene}
          aria-describedby={descriptionId}
          className="link-inline font-semibold aria-disabled:cursor-default aria-disabled:text-ink-2 aria-disabled:no-underline"
        >
          {scene.title}
        </SceneLink>
      </div>
      <p className="whitespace-nowrap font-semibold tabular-nums">{figure}</p>
      <About
        id={descriptionId}
        scene={scene}
        className="basis-full text-md leading-[1.4] text-ink-2"
      />
    </li>
  );
}

/** Com largura, cada frase tem a sua linha: a segunda começava com uma palavra no fim da primeira. */
function Sentences({ children }: { children: string }) {
  return children.split(/(?<=\.) /).map((sentence, index) => (
    <Fragment key={index}>
      {index > 0 && " "}
      <span className="md:block">{sentence}</span>
    </Fragment>
  ));
}

interface ScenarioPickerProps {
  chat: ConversationState;
  queued: SceneId | null;
  onChoose: (id: SceneId) => void;
  onSelectPersona: (personaId: string) => void;
  onCreateAccount: () => void;
  onChooseCountry: (country: Country) => void;
  onRetry: () => void;
}

/**
 * A primeira tela: escolher o que ver, em vez de um chat vazio pedindo um CPF.
 *
 * Não depende do servidor, que pode levar mais de meio minuto para acordar. Ela sai pronta no
 * HTML, e o que for escolhido nesse tempo fica na fila (ver SceneRunner).
 */
export function ScenarioPicker({
  chat,
  queued,
  onChoose,
  onSelectPersona,
  onCreateAccount,
  onChooseCountry,
  onRetry,
}: ScenarioPickerProps) {
  const t = useTranslations("entry");
  const money = useMoney();
  const country = useCountry();
  const { phase, demo, demoStatus, ended } = chat;
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Quem encerrou um atendimento usou um botão que sumiu com ele, e o foco caiu no <body>. Na
  // primeira visita ninguém perdeu nada, e o foco fica onde o navegador o deixou.
  useEffect(() => {
    if (ended === 0 || document.activeElement !== document.body) return;
    titleRef.current?.focus({ preventScroll: true });
  }, [ended]);

  const isAwake = phase === "ready" && demoStatus === "ready";
  const signingIn = isAwake && chat.pending;

  // Quem ouviu que o servidor estava acordando precisa ouvir também que ele acordou: a lista de
  // clientes aparece mais abaixo, sem fazer barulho nenhum.
  const [waited, setWaited] = useState(false);
  if (chat.slow && !isAwake && !waited) setWaited(true);

  const statusOf = (id: SceneId) => {
    if (id !== queued) return undefined;
    // Com o servidor acordado a entrada já começou, ou acabou de terminar. Olhar só para a espera em
    // curso fazia o leitor de tela dizer "Começa assim que o servidor responder" depois da entrada.
    const name = personaFor(id, demo.personas)?.primeiro_nome;
    return isAwake && name ? t("signing_in", { name }) : t("queued");
  };

  // Um roteiro sem o seu cliente terminaria em nada: ele some, em vez de falhar no clique.
  const rows = ROWS.filter(
    (id) => id === "guard" || demoStatus !== "ready" || personaFor(id, demo.personas)
  );

  return (
    <div>
      {/* Existe desde o início, vazia: uma região criada já com texto costuma não ser anunciada. */}
      <p role="status" className="sr-only">
        {queued ? statusOf(queued) : waited && isAwake && t("wake.ready")}
      </p>
      <div className="column pb-3 pt-2.5 md:pt-1.5">
        <h2
          ref={titleRef}
          tabIndex={-1}
          className="text-[2.125rem] font-bold leading-[1.12] tracking-[-0.024em] [word-spacing:0] min-[1200px]:text-6xl md:short:text-3xl"
        >
          <Sentences>{t("title")}</Sentences>
        </h2>
        <p className="mt-3 max-w-[36em] text-pretty">{t("intro")}</p>
        {/* Em tela larga isto e os clientes ficam na coluna ao lado (ver EntryPanel). */}
        <ProjectByline className="mt-2.5 text-md md:hidden" />

        <ul
          aria-label={t("scenes")}
          className="mt-[22px] md:mt-5 md:short:mt-3 [&>.paper+li]:mt-2.5 md:[&>.paper+li]:mt-3"
        >
          {rows.map((id) => {
            const copy = { title: t(`scene.${id}.title`), text: t(`scene.${id}.text`) };
            if (id === "guard") {
              const figure = t("figure.attacks", { count: ATTACKS.length });
              return <Row key={id} {...copy} href="/how-it-works#lab" figure={figure} />;
            }
            const scene: SceneProps = {
              ...copy,
              href: scenePath(id),
              onClick: () => onChoose(id),
              // O escolhido não se apaga: é dele que a tela fala enquanto entra.
              disabled: signingIn && id !== queued,
              status: statusOf(id),
            };
            if (id === "denial") return <Slip key={id} {...scene} />;
            const figure =
              id === "review"
                ? money(REVIEW_REQUEST[country].amount)
                : t("figure.questions", { count: SCENARIOS[country][id].steps.length });
            return <Row key={id} {...scene} figure={figure} />;
          })}
        </ul>
      </div>

      <div className="column pb-[30px] pt-3.5 md:hidden">
        <Explore
          chat={chat}
          onSelect={onSelectPersona}
          onCreateAccount={onCreateAccount}
          onChooseCountry={onChooseCountry}
        />
      </div>
      <WakeNotice chat={chat} queued={queued !== null} onRetry={onRetry} />
    </div>
  );
}
