"use client";

import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { ProjectByline } from "@/components/site/ProjectLinks";
import { Link } from "@/i18n/navigation";
import type { ConversationState } from "@/lib/conversation/state";
import { personaFor, SCENARIOS, type SceneId } from "@/lib/scenarios";
import { scenePath } from "@/lib/scenes/url";
import { cn } from "@/lib/utils";
import { Explore } from "./Explore";
import { WakeNotice } from "./WakeNotice";

/** A ordem da tela. `guard` não é uma conversa: é o laboratório da página "Como funciona". */
const ROWS = ["denial", "review", "guard", "cost"] as const satisfies readonly (SceneId | "guard")[];

/**
 * O ::after estica o alvo do título sobre a linha inteira. Assim o clique vale em qualquer ponto,
 * e o leitor de tela ouve só o título como nome, com a explicação depois.
 */
const TARGET =
  "text-balance text-left font-medium text-navy-ink after:absolute after:inset-0 focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-navy-ink aria-disabled:cursor-default";

/** Ctrl, Cmd, Shift ou Alt no clique: o visitante quer outra aba, e quem cuida disso é o navegador. */
const wantsAnotherTab = (event: MouseEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

interface RowProps {
  title: string;
  text: string;
  /**
   * Toda linha é um link, também as que só mudam a conversa. O HTML chega antes do código, e em um 4G
   * lento um botão ficava uns dois segundos sem ninguém para ouvir o clique. O link funciona sozinho.
   */
  href: string;
  disabled?: boolean;
  /** Com o app pronto, o que o clique faz no lugar de abrir o endereço. */
  onClick?: () => void;
  /** Só na linha escolhida: em que pé ela está. */
  status?: string;
  /** Por onde começar: a única linha com cara de botão cheio. */
  featured?: boolean;
}

/**
 * O fim da linha. É só desenho, porque o alvo é a linha inteira (ver TARGET).
 *
 * Quatro linhas iguais não diziam por onde começar, e o único botão cheio da tela era o de enviar
 * um CPF, que ninguém tem. A largura é a mesma nas quatro, para as setas ficarem alinhadas.
 */
function Trailing({ busy, featured }: { busy: boolean; featured?: boolean }) {
  const t = useTranslations("entry");
  if (busy) {
    return (
      <Loader2 size={16} className="mx-2.5 shrink-0 animate-spin text-navy-ink" aria-hidden="true" />
    );
  }
  return (
    <span
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1 rounded px-2.5 text-sm font-medium",
        featured
          ? "bg-navy text-white transition-colors group-hover:bg-navy-hover"
          : "text-ink-muted group-hover:text-navy-ink"
      )}
      aria-hidden="true"
    >
      {featured && <span className="max-sm:hidden">{t("start")}</span>}
      <ChevronRight size={16} />
    </span>
  );
}

function Row({ title, text, href, disabled, onClick, status, featured }: RowProps) {
  const descriptionId = useId();
  return (
    <li
      className={cn(
        "group relative flex items-center gap-3 py-3.5 pl-4 pr-3 transition-colors",
        !disabled && "hover:bg-navy-tint",
        status && "bg-navy-tint shadow-[inset_3px_0_0_rgb(var(--navy-ink))]"
      )}
    >
      <div className="min-w-0 flex-1">
        <Link
          href={href}
          // Buscar de antemão a tela em que o visitante já está só gastaria a rede dele.
          prefetch={onClick ? false : undefined}
          aria-disabled={disabled}
          aria-describedby={descriptionId}
          onClick={(event) => {
            if (!onClick || wantsAnotherTab(event)) return;
            event.preventDefault();
            if (!disabled) onClick();
          }}
          className={cn("block", TARGET)}
        >
          {title}
        </Link>
        <div id={descriptionId} className="mt-0.5 text-sm leading-relaxed text-ink-muted">
          <p className="text-pretty">{text}</p>
          {status && <p className="mt-1 font-medium text-ink">{status}</p>}
        </div>
      </div>
      <Trailing busy={status !== undefined} featured={featured && !disabled} />
    </li>
  );
}

interface ScenarioPickerProps {
  chat: ConversationState;
  queued: SceneId | null;
  onChoose: (id: SceneId) => void;
  onSelectPersona: (personaId: string) => void;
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
  onRetry,
}: ScenarioPickerProps) {
  const t = useTranslations("entry");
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
    return isAwake
      ? t("signing_in", { name: SCENARIOS[id].persona.first_name })
      : t("queued");
  };

  // Um roteiro sem o seu cliente terminaria em nada: ele some, em vez de falhar no clique.
  const rows = ROWS.filter(
    (id) => id === "guard" || demoStatus !== "ready" || personaFor(id, demo.personas)
  );

  return (
    <div className="flex flex-col md:h-full md:short:h-auto">
      {/* Existe desde o início, vazia: uma região criada já com texto costuma não ser anunciada. */}
      <p role="status" className="sr-only">
        {queued ? statusOf(queued) : waited && isAwake && t("wake.ready")}
      </p>
      <div className="min-h-0 flex-1 md:overflow-y-auto md:short:overflow-visible">
        <div className="mx-auto max-w-2xl px-4 py-6 md:px-6">
          <h2
            ref={titleRef}
            tabIndex={-1}
            className="text-balance text-xl font-semibold leading-snug tracking-tight text-ink focus:outline-none md:text-2xl"
          >
            {t("title")}
          </h2>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted md:text-[0.9375rem]">
            {t("intro")}
          </p>
          <ProjectByline withPages className="mt-3 text-sm leading-relaxed md:hidden" />

          <ul
            aria-label={t("scenes")}
            className="mt-5 divide-y divide-line overflow-hidden rounded border border-line bg-surface md:mt-6"
          >
            {rows.map((id) => (
              <Row
                key={id}
                title={t(`scene.${id}.title`)}
                text={t(`scene.${id}.text`)}
                // Com um roteiro já escolhido, o convite para começar outro só confundiria.
                featured={id === rows[0] && queued === null}
                {...(id === "guard"
                  ? { href: "/how-it-works#lab" }
                  : {
                      href: scenePath(id),
                      onClick: () => onChoose(id),
                      disabled: signingIn,
                      status: statusOf(id),
                    })}
              />
            ))}
          </ul>

          {/* Em tela larga esta lista fica na coluna ao lado (ver EntryPanel). */}
          <Explore chat={chat} onSelect={onSelectPersona} className="mt-7 md:hidden" />
        </div>
      </div>
      <WakeNotice chat={chat} queued={queued !== null} onRetry={onRetry} />
    </div>
  );
}
