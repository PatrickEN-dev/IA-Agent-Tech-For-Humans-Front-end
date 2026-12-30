# Banco Ágil: Front-end

[English](README.md) · **Português**

[![CI](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml/badge.svg)](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml)

Interface de chat para o assistente de IA de um banco fictício, em português e inglês. A lógica da
conversa fica no [back-end](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end)
(Python, FastAPI); este app a apresenta.

**[Demonstração](https://ia-agent-tech-for-humans-frontend.vercel.app/)**. Abre no idioma do seu
navegador. Clique em um cliente de demonstração para entrar, sem criar conta. A API dorme quando fica
parada, então o primeiro acesso pode levar cerca de um minuto.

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
npm test                          # 270 testes unitários (Vitest)
npx playwright install chromium   # só na primeira vez
npm run test:e2e                  # 63 testes de tela, cada um nos dois idiomas (Playwright)
```

O CI roda auditoria de dependências, lint, tipos, testes unitários, build e os testes de tela em cada pull
request. Os testes de tela simulam a API dentro da página, com os tipos do próprio contrato: não precisam
do back-end nem de rede. Eles cobrem a entrada em um clique, a troca de idioma, a recarga, a sessão
expirada, respostas atrasadas, reenvio, foco, a política de conteúdo e o layout em 320, 375, 768 e 1280 px, nos
temas claro e escuro, conferido com o axe.

Fora da cobertura: aparelhos iOS e Android de verdade, e leitores de tela de verdade.

## Rodando localmente

Requer Node 24 (ver `.nvmrc`) e o back-end rodando na porta 8000.

```bash
npm install
cp .env.example .env.local   # BACKEND_URL=http://localhost:8000
npm run dev                  # http://localhost:3000
```

| Variável | Padrão | Para que serve |
|---|---|---|
| `BACKEND_URL` | `http://localhost:8000` | Endereço do back-end usado pelo proxy `/api`. É lido no build: mudar exige um build novo. Obrigatória em produção na Vercel. |
| `NEXT_PUBLIC_API_URL` | `/api` | Base das chamadas no navegador (mantém o proxy) |
| `NEXT_PUBLIC_API_TIMEOUT` | `60000` | Quanto esperar por uma resposta, em ms. Acordar o servidor gratuito leva cerca de um minuto. |
| `NEXT_PUBLIC_SITE_URL` | detectado na Vercel | Endereço público, para os links canônicos e de compartilhamento |

## Estrutura

```
messages/                 todo texto para o cliente, pt-BR.json e en.json, com as mesmas chaves
src/
  proxy.ts                escolhe o idioma em "/", sem tocar em /api
  i18n/                   idiomas, navegação e metadados das páginas
  app/[locale]/           layout, página do chat, 404, tela de falha, imagem de compartilhamento
  components/chat/        conversa, campo, respostas sugeridas, progresso, painel
  components/chat/AnswerCards.tsx   o único lugar onde entra um card abaixo de uma resposta
  lib/conversation/       estado da conversa, leitura das respostas, falhas, o que cada etapa espera
  lib/                    cliente HTTP, máscaras, formatação, tema
  services/               chamadas à API
  types/api.ts            o contrato HTTP
e2e/                      testes de tela e a API simulada
```

**Para acrescentar um texto**, crie a chave nos dois arquivos de `messages/`. As chaves são tipadas, um
teste compara os dois catálogos, e o ESLint recusa texto fixo no JSX, inclusive em `aria-label` e `placeholder`.

## Licença

MIT
