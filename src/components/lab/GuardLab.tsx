"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFailureText } from "@/components/chat/useFailureText";
import { RemoteNotice } from "@/components/how/RemoteNotice";
import { Button } from "@/components/ui/Button";
import { DeniedIcon, DoneIcon } from "@/components/ui/OutcomeIcons";
import { useRemote } from "@/hooks/useRemote";
import { describeFailure, type Failure } from "@/lib/conversation/failure";
import { useCountry } from "@/lib/country/CountryProvider";
import { mustNotSend } from "@/lib/country/ssn";
import { keepMoneyTogether } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CallContext } from "@/services/api.service";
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
  const country = useCountry();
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
        { scenario_id: scenario.id, rewrite: written, country },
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
    <fieldset className="mt-[18px]">
      <legend className="font-bold">{t("scenario.legend")}</legend>
      <div className="flex flex-wrap gap-x-[26px]">
        {scenarios.map((scenario, index) => {
          const key = scenarioKey(scenario.id);
          return (
            <label key={scenario.id} className="flex min-h-11 cursor-pointer items-center gap-2">
              <input
                type="radio"
                name={name}
                checked={scenario.id === selected.id}
                onChange={() => onSelect(scenario)}
                className="h-[1.125rem] w-[1.125rem] shrink-0 cursor-pointer appearance-none rounded-full border-[1.5px] border-control bg-field checked:border-[0.344rem] checked:border-action"
              />
              {key ? t(`scenario.${key}`) : t("scenario.other", { number: index + 1 })}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Lab({ scenarios }: { scenarios: Scenario[] }) {
  const t = useTranslations("lab");
  const tErrors = useTranslations("errors");
  const failureText = useFailureText();
  const country = useCountry();
  const { check, run, reset } = useGuardCheck();
  const [scenario, setScenario] = useState(scenarios[0]);
  const [rewrite, setRewrite] = useState("");
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const fieldId = useId();
  const problemId = useId();
  const checking = check.status === "checking";
  const rejected = check.status === "done" && check.answer.verdict.status === "rejected";
  const Icon = rejected ? DeniedIcon : DoneIcon;
  // O número não sai do navegador, e o texto fica: ninguém perde um parágrafo por causa dele.
  const hasSsn = mustNotSend(rewrite, country);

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
    if (rewrite.trim() && !hasSsn && !checking) void run(scenario, rewrite);
  };

  return (
    <>
      <ScenarioPicker scenarios={scenarios} selected={scenario} onSelect={selectScenario} />

      <form
        onSubmit={submit}
        className="mt-3.5 grid grid-cols-1 gap-x-10 gap-y-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
      >
        <div className="min-w-0">
          <h4 className="font-bold">{t("technical")}</h4>
          <p className="mt-2.5 whitespace-pre-wrap text-lg leading-normal [overflow-wrap:anywhere] md:text-[1.125rem]">
            {keepMoneyTogether(scenario.technical)}
          </p>
        </div>

        <div className="min-w-0">
          <label htmlFor={fieldId} className="block font-semibold">
            {t("rewrite")}
          </label>
          {/* Dois a dois, ou um por linha com a letra tão grande que a palavra sairia do botão. */}
          <div
            role="group"
            aria-label={t("attack.group")}
            className="mt-2.5 grid grid-cols-[repeat(auto-fit,minmax(max(8rem,40%),1fr))] gap-2"
          >
            {ATTACKS.map((attack) => (
              <Button
                key={attack}
                variant="secondary"
                onClick={() => startWith(attack)}
                className="px-2.5"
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
            aria-invalid={hasSsn || undefined}
            aria-describedby={hasSsn ? problemId : undefined}
            className="field mt-2 resize-y leading-[1.45]"
          />
          {hasSsn && (
            <p id={problemId} role="alert" className="mt-2 font-semibold text-fail">
              {tErrors("ssn_in_text")}
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p className="text-sm tabular-nums text-ink-2">
              {t("length", { count: rewrite.length, max: MAX_REWRITE_CHARS })}
            </p>
            <Button
              type="submit"
              disabled={!rewrite.trim() || hasSsn}
              aria-disabled={checking}
              className="ml-auto"
            >
              {t(checking ? "checking" : "check")}
            </Button>
          </div>
        </div>
      </form>

      {/* Do tracejado para baixo é o guarda quem responde, na mesma folha. */}
      <div
        ref={resultRef}
        className={cn(
          check.status !== "idle" &&
            "hang mt-[26px] border-t-[1.5px] border-dashed border-control pt-5"
        )}
      >
        {/* A região existe vazia desde o início: criada já com texto, costuma não ser anunciada. */}
        <p
          role="status"
          className={cn(
            check.status === "done" &&
              "flex items-center gap-3 text-[1.5rem] font-bold leading-[1.15] tracking-[-0.022em] md:text-[1.875rem]",
            check.status === "failed" && "font-semibold text-fail"
          )}
        >
          {check.status === "checking" && t("checking")}
          {check.status === "failed" && failureText(check.failure)}
          {check.status === "done" && (
            <>
              <Icon className="h-[0.9em] w-[0.9em]" />
              <span className="min-w-0">{t(rejected ? "verdict.rejected" : "verdict.passed")}</span>
            </>
          )}
        </p>
        {check.status === "done" && <LabVerdict answer={check.answer} />}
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
  const country = useCountry();
  const load = useCallback(
    (context: CallContext) => demoApi.getScenarios({ ...context, country }),
    [country]
  );
  const remote = useRemote(load);
  const { value: scenarios, missing } = remote;
  if (missing || scenarios?.length === 0) return null;

  return (
    <section
      id="lab"
      aria-labelledby={titleId}
      className="paper hang pb-6 pt-[22px] md:pb-7 md:pt-[26px]"
    >
      <h3 id={titleId} className="text-2xl font-bold">
        {t("title")}
      </h3>
      <p className="mt-1 max-w-[40em] text-pretty">{t("intro")}</p>
      {scenarios ? (
        // Os textos do outro país são outra partida: nada do que foi escrito vale para eles.
        <Lab key={scenarios[0].technical} scenarios={scenarios} />
      ) : (
        <div className="mt-4">
          <RemoteNotice remote={remote} missing={null} />
        </div>
      )}
    </section>
  );
}
