import type { Page } from "@playwright/test";

/** Respostas do back-end usadas pelos testes. São fixtures: ver o comentário em chat.spec.ts. */

export const PERSONAS = {
  demo_mode: true,
  signup_enabled: true,
  aviso: "Ambiente de demonstração com dados fictícios. Não use seu CPF real.",
  personas: [
    {
      id: "52998224725",
      nome: "Maria Helena Santos",
      primeiro_nome: "Maria",
      cpf: "52998224725",
      cpf_formatado: "529.982.247-25",
      data_nascimento: "1990-05-15",
      score: 315,
      limite_atual: 500,
      max_limit_for_score: 1000,
      perfil: "Score 315 · limite R$ 500,00 · teto R$ 1.000,00",
    },
  ],
};

export const INIT_RESPONSE = {
  session_id: "sessao-de-teste",
  message: "Olá! Bem-vindo ao Banco Ágil!\n\nQual é o seu CPF?",
  state: "collecting_cpf",
  authenticated: false,
  current_agent: "triage",
  available_actions: [],
};

export const LOGIN_RESPONSE = {
  session_id: "sessao-de-teste",
  message: "Você entrou como Maria Helena Santos (cliente de demonstração).",
  state: "authenticated",
  authenticated: true,
  token: "token-de-teste",
  user_name: "Maria",
  current_agent: "triage",
  available_actions: ["consultar_limite", "solicitar_aumento", "cotacao_cambio", "atualizar_perfil"],
};

export const LIMIT_RESPONSE = {
  session_id: "sessao-de-teste",
  message: "Seu limite atual: R$ 500,00\nScore: 315\nTeto para esse score: R$ 1.000,00",
  state: "authenticated",
  authenticated: true,
  user_name: "Maria",
  current_agent: "credit",
  available_actions: ["consultar_limite", "solicitar_aumento", "cotacao_cambio", "atualizar_perfil"],
};

export async function mockApi(page: Page) {
  await page.route("**/api/unified/session/**", (route) =>
    route.fulfill({ status: 404, json: { detail: "Sessão não encontrada" } })
  );
  await page.route("**/api/demo/personas", (route) => route.fulfill({ json: PERSONAS }));
  await page.route("**/api/unified/init", (route) => route.fulfill({ json: INIT_RESPONSE }));
  await page.route("**/api/unified/demo-login", (route) => route.fulfill({ json: LOGIN_RESPONSE }));
  await page.route("**/api/unified/chat", (route) => route.fulfill({ json: LIMIT_RESPONSE }));
}
