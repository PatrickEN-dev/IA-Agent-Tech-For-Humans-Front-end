import { describe, expect, it } from "vitest";
import type { Page } from "@playwright/test";
import { MockApi } from "../../e2e/fixtures";
import { Fernanda } from "../../e2e/people.data";
import { parseChatResponse, parsePersonas, parseSnapshot } from "@/lib/conversation/wire";
import { parseDecision, parseSimulation } from "@/lib/credit/parse";
import { parseEvals, parseGuardResult, parseMetrics, parseScenarios } from "@/lib/demo/wire";
import type {
  AgentCall,
  AgentScope,
  AgentType,
  Decision,
  DecisionOutcome,
  DemoPersona,
  Expects,
  Metrics,
  OrchestratorState,
  ProposedAction,
  TraceStep,
  TurnTrace,
} from "@/types/api";
import { MESSAGES } from "@/test/render";
import { chatResponse, decision, persona, proposal, snapshot, turnTrace } from "./builders";
import { unlikeReal } from "./contract";
import { evalReport, metrics, rejection, scenarios } from "./demo";
import { CODES, REAL } from "./realAnswers";

/** A emenda com o back-end: o que ele manda de verdade, contra o que o app espera e os mocks. */

const { demo, chat, session } = REAL;
/** Como o app as guarda: sem os dois campos que a fronteira descarta. */
const answers = Object.values(chat).map(parseChatResponse);

describe("uma resposta de verdade passa inteira pela fronteira", () => {
  it.each(Object.entries(chat))("conversa: %s", (_, answer) => {
    const { token, redirect_suggestion, ...rest } = answer;
    expect(parseChatResponse(answer)).toEqual(rest);
    expect([typeof token, typeof redirect_suggestion]).not.toContain("undefined");
  });

  it.each(Object.entries(session))("retomada: %s", (_, answer) => {
    expect(parseSnapshot(answer)).toEqual(answer);
  });

  it("decisões, casos e simulações", () => {
    for (const each of Object.values(REAL.decision)) expect(parseDecision(each)).toEqual(each);
    for (const each of Object.values(REAL.simulation)) expect(parseSimulation(each)).toEqual(each);
  });

  it("os endereços de demonstração", () => {
    expect(parsePersonas(demo.personas)).toEqual(demo.personas);
    expect(parseMetrics(demo.metrics)).toEqual(demo.metrics);
    expect(parseScenarios(demo.scenarios)).toEqual(demo.scenarios.scenarios);
    expect(parseGuardResult(demo.guard_passed)).toEqual(demo.guard_passed);
    expect(parseGuardResult(demo.guard_rejected)).toEqual(demo.guard_rejected);
    expect(parseEvals(demo.evals)).toEqual(demo.evals);
  });
});

describe("todo código que a API pode mandar existe no app", () => {
  it("nos tipos", () => {
    // Quem confere é o compilador: um valor novo na API reprova o typecheck nesta lista.
    const known: {
      "ChatResponse.state": readonly OrchestratorState[];
      "ChatResponse.current_agent": readonly AgentType[];
      "ChatResponse.expects": readonly Expects[];
      "DecisionView.kind": readonly Decision["kind"][];
      "DecisionView.outcome": readonly DecisionOutcome[];
      "DecisionView.decided_by": readonly Decision["decided_by"][];
      "DemoPersona.goal_code": readonly DemoPersona["goal_code"][];
      "TraceStepView.kind": readonly TraceStep["kind"][];
      "TraceStepView.status": readonly TraceStep["status"][];
      "TraceView.decided_by": readonly TurnTrace["decided_by"][];
      "MetricsView.breaker": readonly Metrics["breaker"][];
      "ProposedActionView.type": readonly ProposedAction["type"][];
      "AgentCallView.outcome": readonly AgentCall["outcome"][];
      "AgentAccessView.scopes": readonly AgentScope[];
    } = CODES;
    expect(Object.values(known).every((values) => values.length > 0)).toBe(true);
  });

  it.each(["pt-BR", "en"] as const)("nos textos (%s)", (locale) => {
    const { credit, trace, lab } = MESSAGES[locale];
    expect(Object.keys(credit.kind)).toEqual(
      expect.arrayContaining([...CODES["DecisionView.kind"]]),
    );
    expect(Object.keys(credit.outcome)).toEqual(
      expect.arrayContaining([...CODES["DecisionView.outcome"]]),
    );
    for (const names of [trace.decided_by, trace.understood]) {
      expect(Object.keys(names)).toEqual(
        expect.arrayContaining([...CODES["TraceView.decided_by"]]),
      );
    }
    const rules = demo.guard_rejected.verdict.violations.map(({ rule }) => rule);
    expect(Object.keys(lab.rule)).toEqual(expect.arrayContaining(rules));
  });
});

describe("todo mock poderia ter vindo de uma API de verdade", () => {
  const decisions = [
    ...Object.values(REAL.decision),
    ...answers.flatMap((answer) => answer.decision ?? []),
  ];
  const snapshots = Object.values(session);

  it("os dos testes de unidade", () => {
    expect(unlikeReal(chatResponse(), answers)).toEqual([]);
    expect(unlikeReal(snapshot(), snapshots)).toEqual([]);
    expect(unlikeReal(persona(), demo.personas.personas)).toEqual([]);
    expect(unlikeReal(decision(), decisions)).toEqual([]);
    expect(
      unlikeReal(
        proposal(),
        answers.map((answer) => answer.proposed_action),
      ),
    ).toEqual([]);
    expect(
      unlikeReal(
        turnTrace(),
        answers.map((answer) => answer.trace),
      ),
    ).toEqual([]);
  });

  it("os da página Como funciona", () => {
    // Só entram ali os que já decidiram algum turno, então a lista muda de uma API para outra.
    const { decided_by, ...numbers } = metrics();
    const { decided_by: real, ...rest } = demo.metrics;
    expect(
      unlikeReal(numbers, [{ ...rest, breaker: numbers.breaker, commit: "", model: "" }]),
    ).toEqual([]);
    expect(CODES["MetricsView.decided_by"]).toEqual(
      expect.arrayContaining(Object.keys(decided_by)),
    );
    expect(CODES["MetricsView.decided_by"]).toEqual(expect.arrayContaining(Object.keys(real)));

    expect(unlikeReal(evalReport(), [demo.evals])).toEqual([]);
    const rejected = rejection("texto", [{ rule: "decision", excerpt: "Aprovado" }]);
    expect(unlikeReal(rejected, [demo.guard_rejected])).toEqual([]);
    // Estes são cópia literal: o laboratório mostra a frase que o servidor montou.
    expect({ scenarios: scenarios("pt-BR") }).toEqual(demo.scenarios);
  });

  it.each(["pt-BR", "en"] as const)("os dos testes de navegador (%s)", (locale) => {
    const api = new MockApi({} as Page, locale);
    const fernanda = new Fernanda(api);
    const cases = [...REAL.cases.waiting.items, ...Object.values(REAL.review)];
    for (const answer of [api.response(), api.signedIn(), api.limit(), fernanda.turn()]) {
      expect(unlikeReal(answer, answers)).toEqual([]);
    }
    const history = fernanda.history([fernanda.approvedMessage("Contas em dia.")]);
    expect(unlikeReal(history, snapshots)).toEqual([]);
    expect(unlikeReal(api.personas(), [demo.personas])).toEqual([]);
    expect(unlikeReal(fernanda.openCase, cases)).toEqual([]);
    expect(unlikeReal(fernanda.decided("approved", "Contas em dia."), cases)).toEqual([]);
    expect(unlikeReal(fernanda.access(), Object.values(REAL.access))).toEqual([]);
  });

  it("e o comparador acusa o que uma API de verdade não mandaria", () => {
    const real = [{ state: "goodbye", items: [{ id: "a" }], name: null }];
    expect(unlikeReal({ state: "goodbye", items: [{ id: "b" }], name: null }, real)).toEqual([]);
    expect(unlikeReal({ state: "welcome", items: [{}], extra: 1 }, real)).toHaveLength(4);
    expect(unlikeReal({ state: "goodbye", items: {}, name: 3 }, real)).toHaveLength(2);
  });
});

describe("as recusas", () => {
  it("têm código e mensagem, menos as duas que o servidor não escreveu", () => {
    const { unknown_address, invalid_field, ...coded } = REAL.error;
    expect(unknown_address.body.detail).toBe("Not Found");
    expect(invalid_field.body.detail).toBeInstanceOf(Array);
    for (const [name, { body }] of Object.entries(coded)) {
      expect(body.detail).toMatchObject({ code: name, message: expect.any(String) });
    }
  });
});
