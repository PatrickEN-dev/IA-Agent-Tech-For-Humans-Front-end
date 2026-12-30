# Banco Ágil: Front-end

[English](README.md) · **Português**

[![CI](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml/badge.svg)](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml)

Interface de chat para o assistente de IA de um banco fictício, em português e inglês. A lógica da
conversa fica no [back-end](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end)
(Python, FastAPI); este app a apresenta.

**[Demonstração](https://ia-agent-tech-for-humans-frontend.vercel.app/)**. Abre no idioma do seu
navegador, sem criar conta. A API dorme quando fica parada e leva cerca de 35 segundos para acordar.

Três roteiros guiados são o caminho mais curto. Cada link abre um deles direto:

| Roteiro | O que mostra |
|---|---|
| [`/pt?scene=denial`](https://ia-agent-tech-for-humans-frontend.vercel.app/pt?scene=denial) | Um pedido negado, com a regra que negou e o que mudaria o resultado |
| [`/pt?scene=review`](https://ia-agent-tech-for-humans-frontend.vercel.app/pt?scene=review) | Um pedido vai para uma pessoa, e você vira o analista que decide |
| [`/pt?scene=cost`](https://ia-agent-tech-for-humans-frontend.vercel.app/pt?scene=cost) | O que decidiu cada resposta, quanto tempo levou e quanto custou |

Há mais duas páginas: [`/pt/how-it-works`](https://ia-agent-tech-for-humans-frontend.vercel.app/pt/how-it-works)
explica a arquitetura com números ao vivo e deixa você tentar enganar o guarda da saída, e
[`/pt/review`](https://ia-agent-tech-for-humans-frontend.vercel.app/pt/review) é a mesa de crédito.

**Tecnologias:** Next.js 16 (App Router) · React 19 · TypeScript · next-intl 4 · Tailwind CSS 3 ·
Vitest · Playwright

## Decisões que valem a leitura

- **A interface nunca lê as frases do assistente.** Botões, máscara, teclado e progresso saem de campos
  tipados (`state`, `expects`, `pending_offer`, `proposed_action`, `available_actions`). Uma versão
  anterior procurava a palavra "deseja" para mostrar Sim e Não, e parou de funcionar assim que uma
  resposta veio em inglês.
- **A conversa mora fora do React.** Trocar de idioma muda de rota e desmonta a página, e o estado de um
  componente iria junto. O `ConversationStore` é um objeto comum, um por aba, o que também permite testar
  as corridas sem navegador.
- **Encerrar é definitivo.** Cada atendimento tem um número e um sinal de cancelamento. Uma resposta que
  chega depois do fim não traz de volta os dados do cliente anterior.
- **Uma mensagem que falhou pode ser reenviada sem risco.** O reenvio usa o mesmo `client_message_id`, e
  o servidor devolve a resposta guardada em vez de agir duas vezes. Quando a resposta não chega, a tela
  diz "Sem resposta", e não "Não enviada", porque o pedido pode ter sido atendido.
- **As máscaras respeitam o que você digitou.** `5/3/1990`, `1990-05-15` e `15051990` são entendidos como
  datas, sem que nenhum dígito mude de lugar. Os testes digitam cada caso tecla a tecla.
- **As páginas saem prontas do build nos dois idiomas**, então a tela abre enquanto a API ainda acorda.
  Isso impede uma Content-Security-Policy com nonce. A política estática, com o que ela cobre e o que não
  cobre, está explicada em [next.config.mjs](next.config.mjs).
- **A API sabe quem está chamando, e o navegador não consegue mentir sobre isso.** O `/api` passa por uma
  [rota no servidor](src/lib/proxy/forward.ts) que descarta tudo o que não está em uma lista de
  cabeçalhos e acrescenta um segredo compartilhado e o endereço do visitante, escrito pela Vercel. Sem
  isso, todos chegariam à API com o mesmo endereço e dividiriam um só limite de uso.
- **Os prazos crescem de dentro para fora.** O proxy desiste em 50 s, a função seria encerrada em 60 s e o
  navegador espera 65 s. Assim uma API dormindo aparece como "ainda iniciando", e não como uma falha
  qualquer. A conta está em [timeouts.ts](src/lib/proxy/timeouts.ts).
- **A rede não é confiável.** Um 200 que não traz o JSON esperado vira um erro comum, com nova tentativa.
  Os campos que um back-end antigo não manda são completados em um lugar só, o `wire.ts`.

## Interface

Direção visual de portal bancário corporativo: superfícies sólidas com bordas de 1 px, raio de 6 px, um
único azul-marinho institucional, verde e vermelho apenas com significado funcional, sem gradientes, vidro
ou animações decorativas.

- Tipografia IBM Plex Sans (números tabulares) servida pelo próprio app, então o build não depende do
  Google.
- Tema claro e escuro sobre os mesmos tokens de cor (`globals.css`), seguindo o sistema ou o botão da
  barra.
- Painel lateral a partir de 768 px, com status, cliente, etapa e serviços. O protocolo só aparece depois
  de uma decisão de verdade.
- Linhas "Rótulo: valor" do back-end viram tabela. É só formatação: uma linha não reconhecida aparece como
  texto.

## Testes

```bash
npm test                          # 748 testes unitários (Vitest)
npx playwright install chromium   # só na primeira vez
npm run test:e2e                  # 219 testes de tela, cada um nos dois idiomas (Playwright)
```

O CI roda auditoria de dependências, lint, tipos, testes unitários, build e os testes de tela em cada pull
request. Os testes de tela simulam a API dentro da página, com os tipos do próprio contrato: não precisam
do back-end nem de rede. A exceção é o proxy, testado no servidor Next de verdade contra uma API de
mentira (`e2e/upstream.mjs`). A suíte cobre os roteiros, os cards de crédito e a mesa do analista, a troca
de idioma, a recarga, a sessão expirada, respostas atrasadas, reenvio, foco, a política de conteúdo e o
layout em 320, 375, 768 e 1280 px, nos temas claro e escuro, conferido com o axe.

**A emenda com o back-end.** `src/test/realAnswers.ts` guarda respostas de verdade da API, uma por endereço
e estado. O compilador as compara com `src/types/`, e `src/test/contract.test.ts` confere que a leitura não
perde nada e que todo mock compartilhado se parece com uma resposta de verdade. `npm run contract:check`
(também no CI) compara este repositório com o `main` do back-end: os campos e códigos do documento OpenAPI,
o `docs/scenarios.json` e os arquivos para onde a página aponta. Quando a API mudar, suba-a em modo demo
com `MCP_ENABLED=true` e rode `npm run contract:record -- http://127.0.0.1:8000`.

Fora da cobertura: o back-end de verdade, aparelhos iOS e Android de verdade, e leitores de tela de verdade.

## Rodando localmente

Requer Node 24 (ver `.nvmrc`) e o back-end rodando na porta 8000.

```bash
npm install
cp .env.example .env.local   # BACKEND_URL=http://localhost:8000
npm run dev                  # http://localhost:3000
```

| Variável | Padrão | Para que serve |
|---|---|---|
| `BACKEND_URL` | `http://localhost:8000` | Para onde o servidor repassa `/api`. Obrigatória em produção: sem ela o build falha. Na Vercel, uma mudança vale a partir do próximo deploy. |
| `PROXY_SECRET` | vazia | Prova ao back-end que o pedido passou por este site, para ele contar o limite de uso por visitante. O mesmo valor nos dois lados. Só no servidor: nunca com o prefixo `NEXT_PUBLIC_`. Em desenvolvimento local fica vazia. |
| `NEXT_PUBLIC_SITE_URL` | detectado na Vercel | Endereço público, para os links canônicos e de compartilhamento |

## Estrutura

```
messages/                 todo texto para o cliente, pt-BR.json e en.json, com as mesmas chaves
src/
  proxy.ts                escolhe o idioma em "/", sem tocar em /api
  i18n/                   idiomas, navegação e metadados das páginas
  app/[locale]/           chat, /how-it-works, /review, layout, tela de falha, imagem de compartilhamento
  app/api/[...path]/      a rota que repassa /api ao back-end
  components/chat/        conversa, campo, respostas sugeridas, progresso, painel
  components/chat/AnswerCards.tsx   o único lugar onde entra um card abaixo de uma resposta
  components/entry/       primeira tela e guia dos roteiros
  components/credit/      cards de decisão, confirmação e simulação
  components/trace/       o que decidiu cada resposta
  components/review/      a mesa de crédito
  lib/conversation/       estado da conversa, leitura das respostas, falhas, o que cada etapa espera
  lib/scenes/             o andamento dos roteiros
  lib/proxy/              o que passa entre o navegador e a API
  lib/                    cliente HTTP, máscaras, formatação, tema
  services/               chamadas à API
  types/api.ts            o contrato HTTP
e2e/                      testes de tela, a API simulada e a API de mentira do proxy
```

**Para acrescentar um texto**, crie a chave nos dois arquivos de `messages/`. As chaves são tipadas, um
teste compara os dois catálogos, e o ESLint recusa texto fixo no JSX, inclusive em `aria-label` e `placeholder`.

## Licença

MIT
