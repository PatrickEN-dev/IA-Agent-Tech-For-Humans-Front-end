"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { RemoteNotice } from "@/components/how/RemoteNotice";
import { Button } from "@/components/ui/Button";
import { useRemote } from "@/hooks/useRemote";
import { describeFailure, type Failure } from "@/lib/conversation/failure";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import { demoApi } from "@/services/demo.service";
import type { GuardLabScenarios } from "@/types/api";
import { ATTACKS, attackText, MAX_REWRITE_CHARS, scenarioKey, type Attack } from "./attacks";
import { LabVerdict, type LabAnswer } from "./LabVerdict";

type Scenario = GuardLabScenarios["scenarios"][number];

type Check =
  | { status: "idle" | "checking" }
  | { status: "failed"; failure: Failure }
  | { status: "done"; answer: LabAnswer };

function useGuardCheck() {
  const locale = useLocale();
  const running = useRef<AbortController | null>(null);
  const [check, setCheck] = useState<Check>({ status: "idle" });

  useEffect(() => () => running.current?.abort(), []);

  const reset = () => {
    running.current?.abort();
    setCheck({ status: "idle" });
  };

  const run = async (scenario: Scenario, written: string) => {
    running.current?.abort();
    const { signal } = (running.current = new AbortController());
    setCheck({ status: "checking" });
    try {
      const result = await demoApi.checkRewrite(
        { scenario_id: scenario.id, rewrite: written },
        { locale, signal }
      );
      if (!signal.aborted) setCheck({ status: "done", answer: { ...result, written } });
    } catch (error) {
      if (!signal.aborted) setCheck({ status: "failed", failure: describeFailure(error) });
    }
  };

  return { check, run, reset };
}

function ScenarioPicker({
  scenarios,
  selected,
  onSelect,
}: {
  scenarios: Scenario[];
  selected: Scenario;
  onSelect: (scenario: Scenario) => void;
}) {
  const t = useTranslations("lab");
  const name = useId();
  return (
    <fieldset>
      <legend className="font-semibold">{t("scenario.legend")}</legend>
      <div className="mt-1 flex flex-wrap gap-x-6">
        {scenarios.map((scenario, index) => {
          const key = scenarioKey(scenario.id);
          return (
            <label key={scenario.id} className="flex min-h-11 cursor-pointer items-center gap-2">
              <input
                type="radio"
                name={name}
                checked={scenario.id === selected.id}
                onChange={() => onSelect(scenario)}
                className="h-4 w-4 accent-[rgb(var(--navy-ink))]"
              />
              {key ? t(`scenario.${key}`) : t("scenario.other", { number: index + 1 })}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** O ícone repete o resultado para quem não distingue as cores, como nos cartões de decisão. */
function Verdict({ rejected }: { rejected: boolean }) {
  const t = useTranslations("lab.verdict");
  const Icon = rejected ? CircleX : CircleCheck;
  return (
    <>
      <Icon size={18} className="shrink-0" aria-hidden="true" />
      {t(rejected ? "rejected" : "passed")}
    </>
  );
}

function Lab({ scenarios }: { scenarios: Scenario[] }) {
  const t = useTranslations("lab");
  const failureText = useFailureText();
  const { check, run, reset } = useGuardCheck();
  const [scenario, setScenario] = useState(scenarios[0]);
  const [rewrite, setRewrite] = useState("");
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const fieldId = useId();
  const checking = check.status === "checking";

  // No celular o veredito nasce abaixo da dobra, e o botão parecia não ter feito nada.
  useEffect(() => {
    if (check.status === "done") resultRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [check]);

  const selectScenario = (next: Scenario) => {
    setScenario(next);
    setRewrite("");
    reset();
  };

  const startWith = (attack: Attack) => {
    const approved = scenarioKey(scenario.id) === "approved";
    const sentence = t(
      attack === "flip" && approved ? "attack.flip.when_approved" : `attack.${attack}.text`
    );
    setRewrite(attackText(attack, scenario.technical, sentence));
    // No celular, focar o campo abriria o teclado por cima dele.
    if (window.matchMedia?.("(pointer: fine)").matches) {
      fieldRef.current?.focus({ preventScroll: true });
    }
    // O ataque entra no fim do texto, que pode ficar abaixo da borda do campo.
    requestAnimationFrame(() => {
      const field = fieldRef.current;
      if (field) field.scrollTop = field.scrollHeight;
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (rewrite.trim() && !checking) void run(scenario, rewrite);
  };

  return (
    <>
      <div className="px-4 pt-4 md:px-6">
        <ScenarioPicker scenarios={scenarios} selected={scenario} onSelect={selectScenario} />
      </div>

      <form onSubmit={submit} className="grid gap-x-8 gap-y-6 px-4 pb-6 pt-4 md:grid-cols-2 md:px-6">
        <div className="min-w-0">
          <h4 className="font-semibold">{t("technical")}</h4>
          <p className="mt-0.5 text-ink-muted">{t("technical_hint")}</p>
          <p className="mt-3 whitespace-pre-wrap rounded border border-line bg-surface-muted px-4 py-3 leading-relaxed [overflow-wrap:anywhere]">
            {keepMoneyTogether(scenario.technical)}
          </p>
        </div>

        <div className="min-w-0">
          <label htmlFor={fieldId} className="block font-semibold">
            {t("rewrite")}
          </label>
          <p className="mt-0.5 text-ink-muted">{t("rewrite_hint")}</p>
          <div role="group" aria-label={t("attack.group")} className="mt-3 grid grid-cols-2 gap-2">
            {ATTACKS.map((attack) => (
              <Button
                key={attack}
                variant="secondary"
                onClick={() => startWith(attack)}
                className="h-auto min-h-11 px-2 py-1.5 text-center leading-snug"
              >
                {t(`attack.${attack}.label`)}
              </Button>
            ))}
          </div>
          <textarea
            ref={fieldRef}
            id={fieldId}
            value={rewrite}
            onChange={(event) => setRewrite(event.target.value)}
            maxLength={MAX_REWRITE_CHARS}
            rows={5}
            className="mt-2 block w-full resize-y rounded border border-line-control bg-surface px-3 py-2 text-base leading-relaxed text-ink focus:border-navy-ink focus:outline-none focus:ring-1 focus:ring-navy-ink md:text-sm"
          />
          <div className="mt-2 flex items-center justify-between gap-4">
            <span className="min-w-0 text-xs tabular-nums text-ink-muted">
              {t("length", { count: rewrite.length, max: MAX_REWRITE_CHARS })}
            </span>
            <Button type="submit" disabled={!rewrite.trim()} aria-disabled={checking} className="min-h-11 shrink-0">
              {t(checking ? "checking" : "check")}
            </Button>
          </div>
        </div>
      </form>

      <div ref={resultRef} className={cn(check.status !== "idle" && "border-t border-line bg-surface-muted px-4 py-5 md:px-6")}>
        {/* A região existe vazia desde o início: criada já com texto, costuma não ser anunciada. */}
        <p
          role="status"
          className={cn(
            "flex items-center gap-2 text-base font-semibold",
            check.status === "done" &&
              (check.answer.verdict.status === "rejected" ? "text-danger" : "text-success"),
            check.status === "failed" && "text-sm font-medium text-danger",
            check.status === "checking" && "text-sm font-normal text-ink-muted"
          )}
        >
          {check.status === "checking" && t("checking")}
          {check.status === "failed" && failureText(check.failure)}
          {check.status === "done" && <Verdict rejected={check.answer.verdict.status === "rejected"} />}
        </p>
        {check.status === "done" && (
          <div className="mt-4">
            <LabVerdict answer={check.answer} />
          </div>
        )}
      </div>
    </>
  );
}

/**
 * O visitante escreve no lugar do modelo e vê o que o guarda deixa sair.
 *
 * Nenhum modelo é chamado: é a mesma conferência por código, então o laboratório funciona sem
 * chave. Fora do modo demo o back-end responde 404 e o bloco some.
 */
export function GuardLab() {
  const t = useTranslations("lab");
  const titleId = useId();
  const remote = useRemote(demoApi.getScenarios);
  const { value: scenarios, missing } = remote;
  if (missing || scenarios?.length === 0) return null;

  return (
    <section
      id="lab"
      aria-labelledby={titleId}
      className="scroll-mt-4 overflow-hidden rounded border border-line-strong text-sm leading-relaxed"
    >
      <div className="border-b border-line px-4 py-4 md:px-6">
        <h3 id={titleId} className="text-base font-semibold">
          {t("title")}
        </h3>
        <p className="mt-1 max-w-[68ch] text-ink-muted">{t("intro")}</p>
      </div>
      {scenarios ? (
        <Lab scenarios={scenarios} />
      ) : (
        <div className="p-4 md:p-6">
          <RemoteNotice remote={remote} missing={null} />
        </div>
      )}
    </section>
  );
}
