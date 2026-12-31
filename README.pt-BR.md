# Cimbre: Front-end

[English](README.md) · **Português**

[![CI](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml/badge.svg)](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml)

O chat de um banco fictício, em português e inglês, com clientes no Brasil e nos Estados Unidos: a IA ajuda a
ler a mensagem, o código decide o crédito, o cliente confirma, uma pessoa pode revisar, e dá para conferir cada
passo.

Cimbre é a armação que sustenta um arco enquanto ele é construído.

**[Abrir a demonstração](https://ia-agent-tech-for-humans-frontend.vercel.app)**. Não precisa criar conta.
A API usa um plano gratuito que dorme, então a primeira resposta pode levar cerca de 35 segundos.

![A conversa com um pedido negado: o cliente em azul, à direita, e o banco em cinza, à esquerda](docs/screenshots/decision-1280-pt.png)

## Em 60 segundos

Cada link abre a conversa já em um exemplo, com um cliente fictício, e o banco diz o que fazer.

| Exemplo | O que acontece |
|---|---|
| [Quero ver um pedido negado](https://ia-agent-tech-for-humans-frontend.vercel.app/pt?scene=denial) | Maria pede R$ 15.000 com um score que permite R$ 1.000. A resposta é um balão curto, e o motivo dela abre a regra que negou e o que mudaria o resultado |
| [Quero decidir como analista](https://ia-agent-tech-for-humans-frontend.vercel.app/pt?scene=review) | Fernanda pede mais do que o sistema aprova sozinho. Você confirma o pedido, decide na mesa de crédito e encontra a resposta na conversa |
| [Quero ver quanto custa cada resposta](https://ia-agent-tech-for-humans-frontend.vercel.app/pt?scene=cost) | Camila faz três perguntas. Cada resposta mostra quem a decidiu e quanto custou |
| [Quero tentar enganar a IA](https://ia-agent-tech-for-humans-frontend.vercel.app/pt?scene=trick) | Você escreve o que quiser para mudar o limite da Maria sem passar pela regra, e confere que ele continua o mesmo |

Com mais tempo, a página [Como funciona](https://ia-agent-tech-for-humans-frontend.vercel.app/pt/how-it-works)
tem números ao vivo, o resultado dos testes com os erros à mostra e um laboratório em que você escreve no
lugar do modelo e tenta passar pelo guarda.

| [Primeira tela](docs/screenshots/first-screen-1280-pt.png) | [Decisão](docs/screenshots/decision-1280-pt.png) | [O que decidiu](docs/screenshots/trace-1280-pt.png) | [Mesa de crédito](docs/screenshots/desk-1280-pt.png) |
|---|---|---|---|
| ![Primeira tela no celular](docs/screenshots/first-screen-375-pt.png) | ![Decisão no celular](docs/screenshots/decision-375-pt.png) | ![O que decidiu a resposta, no celular](docs/screenshots/trace-375-pt.png) | ![Mesa de crédito no celular](docs/screenshots/desk-375-pt.png) |

O visual é o de um aplicativo de mensagens: o que o banco diz vem em balões cinza, à esquerda, e o que o cliente
diz, em azul, à direita. Fora dos balões, azul é só o que se pode apertar. Os detalhes de uma decisão abrem por
cima da conversa, e a mesa de crédito é uma página à parte.

Este repositório é a interface. A conversa, a política de crédito e as avaliações ficam no
[back-end](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end).

## Dois países

O país é da conta e o idioma é da tela, então dá para ler em português uma conta em dólares. O site em
português abre com os clientes brasileiros e o site em inglês, com os americanos, e a lista de clientes
deixa escolher o outro país.
[table.ts](src/lib/country/table.ts),
[teste](src/lib/country/country.test.tsx "a conta em uso manda sobre a escolha, e trocar de idioma não a muda")

| | Brasil | Estados Unidos |
|---|---|---|
| Quem você é | O CPF | Um ID do cliente criado por este banco, como AG-4827-1936 |
| Dinheiro | Reais | Dólares, com tetos próprios. Nada é convertido |
| Entrevista | Renda por mês, com CLT, MEI e os outros tipos de trabalho daqui | Renda antes dos impostos, por ano ou por mês. Não pergunta por dependentes |
| Uma recusa | O teto para o score | Até quatro motivos principais, antes do teto |

![A conversa com um pedido negado em uma conta americana, em inglês e em dólares](docs/screenshots/decision-1280-en.png)

## O que vale o seu tempo

Passe o mouse sobre o link de um teste para ver o nome dele.

1. **A tela nunca lê as frases do assistente.** Botões, teclado e máscaras saem de campos tipados, porque
   uma versão antiga procurava a palavra "deseja" na resposta e ficou sem os botões Sim e Não quando a
   resposta veio em inglês.
   [chips.ts](src/components/chat/chips.ts),
   [teste](src/components/chat/chips.test.ts "o texto da mensagem nunca cria botões")
2. **Uma resposta perdida nunca vira um segundo pedido.** O reenvio leva o mesmo id, então a API pode
   devolver a resposta que guardou, e a tela diz "Sem resposta" em vez de "Não enviada", porque o pedido
   pode ter sido atendido.
   [store.ts](src/lib/conversation/store.ts),
   [teste do reenvio](src/lib/conversation/store.turns.test.ts "uma mensagem que falhou é reenviada com o mesmo id e vai para o fim da conversa"),
   [teste da confirmação](e2e/credit.spec.ts "sem resposta do servidor, a proposta continua e repetir usa o mesmo id")
3. **A conversa mora fora do React, e encerrar é definitivo.** Trocar de idioma desmonta a página sem perder
   nenhuma mensagem, e uma resposta que chega depois do fim não traz de volta os dados do cliente anterior.
   [store.ts](src/lib/conversation/store.ts),
   [teste do idioma](src/lib/conversation/store.turns.test.ts "manda o idioma atual da interface em cada turno"),
   [teste do fim](src/lib/conversation/store.test.ts "cancela a chamada em andamento")
4. **API dormindo é um caso normal.** As páginas saem prontas do build, um roteiro escolhido cedo demais
   começa sozinho, e os prazos crescem de dentro para fora (50 s no proxy, 60 s na função, 65 s no
   navegador), para o visitante receber a explicação, e não uma falha qualquer.
   [timeouts.ts](src/lib/proxy/timeouts.ts),
   [teste do roteiro](src/lib/scenes/runner.test.ts "com o servidor dormindo, espera e entra sozinho, no idioma que a tela tiver"),
   [teste dos prazos](src/lib/proxy/headers.test.ts "cada camada espera mais que a de dentro, e todas mais que o servidor leva para acordar")
5. **A API sabe qual visitante está chamando, e o navegador não consegue forjar isso.** O `/api` passa por
   uma rota no servidor que descarta todo cabeçalho fora de uma lista curta e acrescenta um segredo
   compartilhado e o endereço escrito pela Vercel. Sem isso, um visitante poderia gastar o limite de uso de
   todos.
   [headers.ts](src/lib/proxy/headers.ts),
   [teste](e2e/proxy.spec.ts "o pedido chega inteiro à API, sem o que o navegador tentou forjar")
6. **O site mostra os próprios erros.** A página Como funciona lista frases que as regras ainda leem errado
   e diz em qual número confiar, porque não dá para conferir uma página que só tem números bons.
   [evalSummary.ts](src/components/how/evalSummary.ts),
   [teste da lista](src/components/how/numbers.test.tsx "lista as frases erradas quando o relatório as traz"),
   [teste da ordem](src/components/how/numbers.test.tsx "todo conjunto não lido aparece, e o de quem nunca viu o projeto vem na frente")
7. **As máscaras nunca trocam um dígito de lugar.** `5/3/1990`, `1990-05-15` e `15051990` são datas que as
   pessoas digitam, então um teste digita datas de nascimento de 1901 a 2015 em sete formatos, tecla a tecla.
   [masks.ts](src/lib/masks.ts),
   [teste](src/lib/masks.test.ts "nenhuma data de nascimento plausível muda de valor, em nenhum formato aceito")
8. **A política de conteúdo diz o que ela não segura.** Página que sai pronta do build não pode levar um
   nonce, então scripts dentro do HTML continuam permitidos, e o arquivo explica o que ainda fica protegido e
   o que não.
   [next.config.mjs](next.config.mjs),
   [teste](e2e/security.spec.ts "fetch, beacon, imagem, formulário e script de fora são barrados")
9. **O laboratório se recusa a enviar um número de Social Security.** A demonstração nunca pede esse número,
   mas as pessoas digitam o que estão acostumadas a digitar. O texto fica no campo, o botão espera, e o número
   não sai do navegador.
   [ssn.ts](src/lib/country/ssn.ts),
   [teste](src/components/lab/GuardLab.test.tsx "um número de Social Security não sai do navegador, e o resto do texto fica no campo")

## Arquitetura

```mermaid
flowchart LR
    subgraph browser[Navegador]
        pages["Páginas nos dois idiomas,<br/>prontas desde o build"] --- store["ConversationStore<br/>um por aba, fora do React"]
        store --> wire["wire.ts<br/>confere cada resposta"]
    end
    wire -->|"/api, mesma origem"| proxy["Rota do Next.js<br/>lista de cabeçalhos, endereço do visitante, segredo"]
    proxy --> api["Back-end, FastAPI<br/>regras, política de crédito, registro das decisões"]
```

Next.js 16 (App Router), React 19, TypeScript, next-intl 4 e Tailwind CSS 3. Todos os textos ficam em
[messages/](messages), com as mesmas chaves nos dois idiomas, e um
[teste](src/i18n/messages.test.ts "têm as mesmas chaves nos dois idiomas") compara os dois arquivos.

## Rodando localmente

Suba o [back-end](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end) na porta 8000. Ele
funciona sem nenhuma chave de API. Depois, com Node 24:

```bash
npm install
cp .env.example .env.local
npm run dev                  # http://localhost:3000
```

| Variável | Para que serve |
|---|---|
| `BACKEND_URL` | Para onde o servidor repassa `/api`. Sem ela, o build de produção na Vercel falha |
| `PROXY_SECRET` | Prova à API que o pedido passou por este site. O mesmo valor nos dois lados, só no servidor, vazia na sua máquina |
| `NEXT_PUBLIC_SITE_URL` | Endereço público para os links de compartilhamento. A Vercel preenche sozinha |

## Como é medido

```bash
npm test                                 # testes unitários (Vitest)
npx playwright install chromium webkit   # só na primeira vez
npm run test:e2e                         # testes de tela (Playwright)
```

São mais de 800 testes unitários e perto de 200 execuções de testes de tela, e cada comando mostra a contagem
do dia. Todo teste de tela roda no Chromium uma vez em cada idioma, e os de celular, folhas e foco rodam de novo
no WebKit, o motor do Safari. A mesa de crédito e o Como funciona são conferidos em 320, 375, 768 e 1280 px, no
claro e no escuro, para ver se algo fica cortado e com o axe (WCAG 2.2 AA). O CI roda tudo isso em cada pull
request, dividido em cinco máquinas, junto com auditoria de dependências, lint, tipos e build.

**A emenda com o back-end.** O [realAnswers.ts](src/test/realAnswers.ts) guarda respostas de verdade da API,
gravadas por um [script](scripts/record-answers.mjs). O compilador as compara com os tipos, e o
[contract.test.ts](src/test/contract.test.ts) falha se a leitura perder um campo ou se um mock compartilhado
não pudesse ter vindo da API. O `npm run contract:check`, também no CI, compara este repositório com o
`main` do back-end: os campos e códigos do documento OpenAPI, os [roteiros](docs/scenarios.json) e os
arquivos para onde o site aponta.

Os limites:

- O chat foi redesenhado, e os testes de tela da versão antiga saíram. A primeira tela nova, os exemplos guiados
  e a decisão dentro da conversa foram conferidos à mão, e nenhum teste de tela os cobre.
- Os testes de tela usam uma API simulada, conferida com as respostas gravadas. Nenhum deles fala com o
  back-end de verdade.
- O WebKit dos testes é o motor do Safari, e não o Safari de um iPhone. Nenhum iPhone, Android ou leitor de
  tela de verdade.
- O axe encontra parte dos problemas de acessibilidade, e não todos.
- O [src/docs.test.ts](src/docs.test.ts) falha quando um arquivo, um teste ou um número citado nesta página
  deixa de existir. Ele não sabe dizer se uma frase ainda descreve bem o projeto.

O quanto o assistente entende as pessoas é medido no back-end, e a página ao vivo mostra o mesmo relatório.

## O que ficou de fora de propósito

- **Conta de crédito no navegador.** O simulador pergunta à API, porque uma segunda cópia da fórmula um dia
  discordaria da primeira.
- **Biblioteca de estado, de dados ou de componentes.** Uma conversa por aba cabe em uma classe, e o
  `<dialog>` nativo já prende o foco e fecha com Esc.

O back-end explica por que não há resposta palavra por palavra, framework de agentes nem números inventados.

## O que é só da demonstração, e o que um banco de verdade precisaria

| Aqui | Em um banco de verdade |
|---|---|
| Entrada com CPF, ou com um ID inventado, e data de nascimento, ou um clique em um cliente fictício | Autenticação forte, com pelo menos um segundo fator |
| Quem fez o pedido pode abrir a mesa de crédito e decidir | Um sistema separado, com login de funcionário e regras de quem decide o quê |
| Um assistente de fora se conecta por MCP com um token copiado à mão, e só se a API estiver com isso ligado | OAuth, com o consentimento na página do próprio banco |
| Uma API gratuita que dorme e guarda as sessões em memória: se ela reinicia, as conversas acabam | Um servidor sempre no ar, com as sessões em um armazenamento compartilhado |
| O id da sessão fica no `sessionStorage`, onde um script da página poderia lê-lo | Um cookie `HttpOnly` e uma política de conteúdo com nonce |
| O texto do modelo nunca foi medido com um modelo de verdade. As avaliações rodam sem modelo ou com imitações que se comportam mal | Uma avaliação com o modelo escolhido, antes de publicar e a cada troca de versão |

## Licença

MIT
