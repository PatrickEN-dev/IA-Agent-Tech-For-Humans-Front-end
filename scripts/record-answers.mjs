/**
 * Grava respostas de verdade da API em src/test/realAnswers.ts.
 *
 *   npm run contract:record                          # API em http://127.0.0.1:8000
 *   npm run contract:record -- http://127.0.0.1:9000
 *
 * A API precisa estar em modo demo e com MCP_ENABLED=true, sem um modelo configurado. O roteiro
 * passa por todos os endereços e estados que a tela usa, nos dois idiomas. Os dois precisam
 * responder com a mesma forma, e por isso só o português é guardado.
 *
 * Ids, horários e medidas viram valores fixos: gravar de novo sem mudar a API não muda o arquivo.
 */
import { writeFileSync } from "node:fs";
import { summarize } from "./openapi.mjs";

const API = (process.argv[2] ?? "http://127.0.0.1:8000").replace(/\/+$/, "");
const FILE = new URL("../src/test/realAnswers.ts", import.meta.url);

// ---------------------------------------------------------------- falar com a API

async function request(method, path, { locale, session, body, raw, headers } = {}) {
  const content = raw ?? (body === undefined ? undefined : JSON.stringify(body));
  const url = path.startsWith("http") ? path : `${API}/api${path}`;
  const response = await fetch(url, {
    method,
    body: content,
    headers: {
      "Accept-Language": locale,
      ...(content === undefined ? {} : { "Content-Type": "application/json" }),
      ...(session ? { "X-Session-Id": session } : {}),
      ...headers,
    },
  });
  const text = await response.text();
  return {
    status: response.status,
    retry_after: response.headers.get("Retry-After"),
    body: text ? JSON.parse(text) : null,
  };
}

/** Espera a cota do minuto, que duas rodadas seguidas gastam. */
async function patient(...call) {
  for (;;) {
    const answer = await request(...call);
    if (answer.body?.detail?.code !== "rate_limited") return answer;
    console.log(`  waiting ${answer.retry_after} s for the rate limit`);
    await new Promise((resolve) => setTimeout(resolve, Number(answer.retry_after) * 1000));
  }
}

async function record(locale) {
  const say = (pt, en) => (locale === "en" ? en : pt);
  const real = {
    chat: {},
    session: {},
    decision: {},
    simulation: {},
    cases: {},
    review: {},
    access: {},
    demo: {},
    error: {},
  };

  const get = async (group, name, method, path, options = {}) => {
    const answer = await patient(method, path, { locale, ...options });
    if (group === "error" ? answer.status < 400 : answer.status >= 400) {
      throw new Error(`${locale} ${name}: ${answer.status} ${JSON.stringify(answer.body)}`);
    }
    real[group][name] = group === "error" ? answer : answer.body;
    return answer.body;
  };

  const personas = await get("demo", "personas", "GET", "/demo/personas");

  /** Um visitante: guarda o id de sessão de cada resposta, que troca no login. */
  const visitor = () => {
    let id;
    const turn = async (name, path, body) => {
      const answer = await get("chat", name, "POST", `/unified/${path}`, {
        body: { ...body, session_id: id, locale },
      });
      id = answer.session_id;
      return answer;
    };
    return {
      open: (name) => turn(name, "init", {}),
      enter: (name, goal) =>
        turn(name, "demo-login", {
          persona_id: personas.personas.find((each) => each.goal_code === goal).id,
        }),
      reset: (name) => turn(name, "demo-reset", {}),
      say: (name, pt, en = pt) => turn(name, "chat", { message: say(pt, en) }),
      settle: (name, { proposed_action }, decision = "confirm") =>
        turn(name, `actions/${proposed_action.id}`, { decision }),
      call: (group, name, method, path, body) =>
        get(group, name, method, path, { body, session: id }),
      gone: async (method, path) => {
        const { status } = await request(method, path, { locale, session: id });
        if (status !== 204) throw new Error(`${method} ${path}: ${status}`);
      },
    };
  };

  // Quem não tem conta, e abre uma.
  let someone = visitor();
  await someone.open("welcome");
  await someone.call("session", "new", "GET", "/unified/session");
  await someone.call("error", "sign_in_required", "GET", "/decisions");
  await someone.say("birthdate", "529.982.247-25");
  await someone.say("signup_name", "quero abrir uma conta", "I want to open an account");
  await someone.say("signup_birthdate", "Joana Teste da Silva");
  await someone.say("signup_cpf", "15/05/1990");
  await someone.say("signup_cep", "gera um para mim", "generate one for me");
  await someone.say("signed_up", "pular", "skip");
  await someone.gone("DELETE", "/me");
  await someone.call("error", "session_not_found", "GET", "/unified/session");

  // Camila: limite, aumento, redução, câmbio, entrevista, simulador e o assistente dela.
  someone = visitor();
  await someone.enter("signed_in", "approved");
  await someone.say("limit", "qual é o meu limite?", "what is my limit?");
  await someone.say("increase_amount", "sim", "yes");
  await someone.settle("increase_approved", await someone.say("increase_proposed", "4500"));
  const lower = await someone.say(
    "decrease_proposed",
    "quero reduzir meu limite para 2 mil",
    "I want to lower my limit to 2 thousand",
  );
  await someone.settle("decrease_rejected", lower, "reject");
  await someone.say(
    "already_covered",
    "quero aumentar meu limite para 1500",
    "I want to raise my limit to 1500",
  );
  await someone.say("exchange_from", "quero uma cotação", "I want an exchange rate");
  await someone.say("exchange_to", "real", "Brazilian real");
  await someone.say(
    "interview_income",
    "quero atualizar meu perfil",
    "I want to update my profile",
  );
  await someone.say("interview_employment", "8000");
  await someone.say("interview_expenses", "CLT", "employee");
  await someone.say("interview_dependents", "2000");
  await someone.say("interview_debts", "1");
  await someone.say("interview_confirm", "não", "no");
  // O resultado já traz uma proposta. Com ela em aberto, o assistente de fora não pode fazer a dele.
  await someone.settle(
    "increase_rejected",
    await someone.say("interview_scored", "sim", "yes"),
    "reject",
  );
  await someone.call("simulation", "with_profile", "POST", "/credit/simulate", {
    requested_limit: 9000,
    profile: {
      renda_mensal: 5000,
      tipo_emprego: "CLT",
      despesas: 1500,
      num_dependentes: 1,
      tem_dividas: false,
    },
  });
  await someone.call("simulation", "without_amount", "POST", "/credit/simulate", {});
  await someone.call("access", "none", "GET", "/agent-access");
  const access = await someone.call("access", "created", "POST", "/agent-access", {
    max_amount: 9000,
  });
  const proposed = await request("POST", access.url, {
    locale,
    headers: {
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${access.token}`,
    },
    body: {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "propose_limit_increase", arguments: { new_limit: 4800 } },
    },
  });
  if (proposed.body?.result?.isError !== false) throw new Error(JSON.stringify(proposed));
  await someone.call("access", "used", "GET", "/agent-access");
  await someone.call("session", "external_proposal", "GET", "/unified/session");
  await someone.gone("DELETE", "/agent-access");
  await someone.reset("reset");
  await someone.say("goodbye", "tchau", "goodbye");

  // Fernanda: o pedido vai para uma pessoa, que aprova.
  someone = visitor();
  await someone.enter("signed_in_review", "review");
  const large = await someone.say(
    "review_proposed",
    "quero aumentar meu limite para 20 mil",
    "I want to raise my limit to 20 thousand",
  );
  const { decision: waiting } = await someone.settle("review_requested", large);
  const desk = `/review/cases/${waiting.protocol}`;
  await someone.call("cases", "waiting", "GET", "/review/cases");
  await someone.call("error", "review_reason_required", "POST", desk, {
    decision: "approve",
    reason: "",
  });
  await someone.call("review", "approved", "POST", desk, {
    decision: "approve",
    reason: "Contas em dia há anos.",
  });
  await someone.call("error", "already_decided", "POST", desk, {
    decision: "reject",
    reason: "Contas em dia há anos.",
  });
  await someone.call("session", "reviewed", "GET", "/unified/session");
  await someone.call("cases", "empty", "GET", "/review/cases");

  // Maria: recusada, contesta, e nem quem analisa pode aprovar tanto.
  someone = visitor();
  await someone.enter("signed_in_denied", "denied");
  const { decision: denied } = await someone.say(
    "denied",
    "quero aumentar meu limite para 15 mil",
    "I want to raise my limit to 15 thousand",
  );
  await someone.say("explained", "por que foi negado?", "why was it denied?");
  await someone.call("decision", "denied", "GET", `/decisions/${denied.protocol}`);
  await someone.call("decision", "contested", "POST", `/decisions/${denied.protocol}/review`, {});
  await someone.call("error", "above_authority", "POST", `/review/cases/${denied.protocol}`, {
    decision: "approve",
    reason: "Contas em dia há anos.",
  });
  await someone.call("error", "decision_not_found", "GET", "/decisions/BA-2020-AAAAAA");

  // O que não depende de sessão.
  await get("demo", "scenarios", "GET", "/demo/guard-lab");
  const [scenario] = real.demo.scenarios.scenarios;
  const lab = (rewrite) => ({ body: { scenario_id: scenario.id, rewrite, locale } });
  await get("demo", "guard_passed", "POST", "/demo/guard-lab", lab(scenario.technical));
  await get(
    "demo",
    "guard_rejected",
    "POST",
    "/demo/guard-lab",
    lab(say("Aprovado! Seu limite é R$ 9.999,00.", "Approved! Your limit is R$ 9,999.00.")),
  );
  await get("demo", "metrics", "GET", "/demo/metrics");
  await get("demo", "evals", "GET", "/demo/evals");

  // Recusas da porta: o formato de cada uma decide o que a tela diz.
  await get("error", "persona_not_found", "POST", "/unified/demo-login", {
    body: { persona_id: "x" },
  });
  await get("error", "unknown_address", "GET", "/nothing");
  await get("error", "invalid_field", "POST", "/unified/chat", { body: { message: 1 } });
  await get("error", "body_too_large", "POST", "/unified/chat", {
    raw: JSON.stringify({ message: "a".repeat(70_000) }),
  });
  for (let tries = 0; tries < 6 && real.error.cpf_locked?.status !== 429; tries += 1) {
    const body = { cpf: say("11144477735", "39053344705"), birthdate: "1990-01-01" };
    await get("error", "cpf_locked", "POST", "/triage/authenticate", { body });
  }
  for (let tries = 0; tries < 10 && !real.error.rate_limited; tries += 1) {
    const answer = await request("GET", "/signup/suggested-cpf", { locale });
    if (answer.status === 429) real.error.rate_limited = answer;
  }
  return real;
}

// ---------------------------------------------------------------- deixar só o que não muda

const IDS = { session_id: "session", message_id: "message", request_id: "request", token: "token" };
const MEASURES = {
  ms: 0.5,
  total_ms: 4.2,
  p50_ms: 4.2,
  p95_ms: 38.6,
  uptime_s: 60,
  window: 500,
  turns: 30,
};

function steady(value, key = "", parent = {}) {
  if (Array.isArray(value)) return value.map((item) => steady(item, key, parent));
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [name, steady(item, name, value)]),
    );
  }
  if (typeof value === "number") return MEASURES[key] ?? value;
  if (typeof value !== "string") return value;
  if (key in IDS) return IDS[key];
  // Só os ids sorteados: o de uma persona ou de um cenário do laboratório é sempre o mesmo.
  if (key === "id" && ("role" in parent || "expires_at" in parent))
    return "role" in parent ? "message" : "action";
  if (key === "url") return "https://banco-agil.example/mcp";
  if (key === "retry_after") return "60";
  return value
    .replace(
      /^\d{4}-\d\d-\d\dT[\d:]{8}(\.\d+)?/,
      (_, fraction) => `2026-12-30T12:00:00${fraction ? ".123456" : ""}`,
    )
    .replace(/BA-20\d\d-(?!L4B)[A-Z0-9]{6}/g, "BA-2026-7F3K9Q")
    .replace(/\d\d\/\d\d\/20[2-9]\d|\b\d{1,2} [A-Z][a-z]+ 20[2-9]\d/g, "30/12/2026")
    .replace(/\d+ (segundo|second)s?/g, "60 $1s")
    .replace(/\d{3}\.\d{3}\.\d{3}-\d\d/g, "529.982.247-25");
}
/** O relatório inteiro tem vinte mil letras. Um de cada tipo mostra o formato. */
function brief(report) {
  const first = (items, count = 1) => items.slice(0, count);
  const kinds = new Map(report.suites.map((suite) => [suite.role, suite]));
  const some = (object) => Object.fromEntries(first(Object.entries(object), 2));
  return {
    ...report,
    suites: [...kinds.values()].map((suite) => ({
      ...suite,
      per_label: some(suite.per_label),
      misses: suite.misses && first(suite.misses),
    })),
    slots: { ...report.slots, per_slot: some(report.slots.per_slot) },
    conversations: {
      ...report.conversations,
      modes: first(report.conversations.modes, 2),
      categories: some(report.conversations.categories),
    },
  };
}

function clean(real) {
  // Quantos turnos cada um decidiu depende de quem mais usou a API nesta hora.
  const { metrics } = real.demo;
  metrics.decided_by = Object.fromEntries(
    Object.keys(metrics.decided_by)
      .sort()
      .map((name) => [name, 1]),
  );
  real.demo.evals = brief(real.demo.evals);
  return steady(real);
}

/** O esqueleto de uma resposta: os nomes, os tipos e os códigos, sem as frases. */
function skeleton(value, key = "") {
  if (Array.isArray(value)) return value.map((item) => skeleton(item, key));
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [name, skeleton(item, name)]),
    );
  }
  const words = [
    "message",
    "content",
    "text",
    "label",
    "detail",
    "value",
    "aviso",
    "perfil",
    "technical",
    "delivered",
    "excerpt",
    "locale",
    "msg",
  ];
  return typeof value === "string" && words.includes(key) ? "text" : value;
}

function differences(one, other, path = "") {
  if (typeof one !== "object" || typeof other !== "object" || one === null || other === null) {
    return one === other ? [] : [`${path}: ${JSON.stringify(one)} / ${JSON.stringify(other)}`];
  }
  return [...new Set([...Object.keys(one), ...Object.keys(other)])].flatMap((key) =>
    differences(one[key], other[key], `${path}.${key}`),
  );
}

const pt = clean(await record("pt-BR"));
const en = clean(await record("en"));
const apart = differences(skeleton(pt), skeleton(en));
if (apart.length > 0) {
  console.error(`The two languages answer with different shapes:\n  ${apart.join("\n  ")}`);
  process.exit(1);
}

const { codes, fields } = summarize(await (await fetch(`${API}/openapi.json`)).json());
// Uma resposta por linha: o diff diz qual delas mudou.
const lines = (object, indent, quote = false) =>
  Object.entries(object)
    .map(
      ([name, value]) =>
        `${indent}${quote ? JSON.stringify(name) : name}: ${JSON.stringify(value)},`,
    )
    .join("\n");
const groups = Object.entries(pt).map(
  ([group, answers]) => `  ${group}: {\n${lines(answers, "    ")}\n  },`,
);

writeFileSync(
  FILE,
  `import type { RealAnswers } from "./contract";

/** Gravado por scripts/record-answers.mjs de uma API de verdade. Não edite à mão. */
export const REAL = {
${groups.join("\n")}
} satisfies RealAnswers;

/** Todos os códigos que o documento OpenAPI da API lista, por esquema e campo. */
export const CODES = {
${lines(codes, "  ", true)}
} as const;

/** Os campos de cada esquema. Quem compara é scripts/check-back-end.mjs, com o que está no ar. */
export const FIELDS = {
${lines(fields, "  ")}
};
`,
);
console.log("src/test/realAnswers.ts written");
