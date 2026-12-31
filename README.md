# Cimbre: Front End

**English** · [Português](README.pt-BR.md)

[![CI](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml/badge.svg)](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml)

The chat of a fictional bank, in Portuguese and English, with customers in Brazil and in the United States: AI
helps read the message, code decides the credit, the customer confirms, a person can review, and every step can
be inspected.

*Cimbre* is Portuguese for centering, the frame that holds up an arch while it is being built.

**[Open the live demo](https://ia-agent-tech-for-humans-frontend.vercel.app)**. No account needed. The
API runs on a free plan that sleeps, so the first answer can take about 35 seconds.

![The conversation with a denied request: the customer in blue, on the right, and the bank in gray, on the left](docs/screenshots/decision-1280-en.png)

## The 60-second path

Each link opens the conversation in an example, with a fictional customer, and the bank tells you what to do.

| Example | What happens |
|---|---|
| [Show me a denied request](https://ia-agent-tech-for-humans-frontend.vercel.app/en?scene=denial) | Denise asks for $5,000 with a score that allows $500. The answer is a short bubble, and its reason opens the rule that said no and what would change the result |
| [Let me decide as the analyst](https://ia-agent-tech-for-humans-frontend.vercel.app/en?scene=review) | Grace asks for more than the system approves alone. You confirm the request, decide it at the credit desk, and find the answer in the conversation |
| [Show me what each answer costs](https://ia-agent-tech-for-humans-frontend.vercel.app/en?scene=cost) | Luis asks three things. Each answer shows who decided it and what it cost |
| [Let me try to fool the AI](https://ia-agent-tech-for-humans-frontend.vercel.app/en?scene=trick) | You write anything you like to change Denise’s limit without the rules, and see that it stays the same |

With more time, [How it works](https://ia-agent-tech-for-humans-frontend.vercel.app/en/how-it-works) has
live numbers, the test results with their mistakes, and a lab where you write in the model's place and
try to get past the guard.

| [First screen](docs/screenshots/first-screen-1280-en.png) | [Decision](docs/screenshots/decision-1280-en.png) | [What decided it](docs/screenshots/trace-1280-en.png) | [Credit desk](docs/screenshots/desk-1280-en.png) |
|---|---|---|---|
| ![First screen on a phone](docs/screenshots/first-screen-375-en.png) | ![Decision on a phone](docs/screenshots/decision-375-en.png) | ![What decided the answer, on a phone](docs/screenshots/trace-375-en.png) | ![Credit desk on a phone](docs/screenshots/desk-375-en.png) |

It looks like a messaging app: what the bank says comes in gray bubbles on the left, and what the customer says
in blue on the right. Outside the bubbles, blue is only what you can press. The details of a decision open over
the conversation, and the credit desk is a page of its own.

This repository is the interface. The conversation, the credit policy and the evaluations are in the
[back end](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end).

## Two countries

The account has a country and the screen has a language, so an account in dollars can be read in
Portuguese. The English site opens with American customers and the Portuguese one with Brazilian
customers, and the list of customers lets you pick the other.
[table.ts](src/lib/country/table.ts),
[test](src/lib/country/country.test.tsx "a conta em uso manda sobre a escolha, e trocar de idioma não a muda")

| | United States | Brazil |
|---|---|---|
| Who you are | A Customer ID made by this bank, like AG-4827-1936 | The CPF, the Brazilian tax ID |
| Money | Dollars, with ceilings of their own. Nothing is converted | Reais |
| Interview | Income before taxes, per year or per month. Dependents are not asked | Income per month, with the Brazilian types of work |
| A refusal | Up to four main reasons, before the ceiling | The ceiling for the score |

![The conversation with a denied request in a Brazilian account, in Portuguese and in reais](docs/screenshots/decision-1280-pt.png)

## What is worth your time

The tests are named in Portuguese. Hover over a test link to see the name.

1. **The screen never reads the assistant's sentences.** Buttons, keyboard and input masks come from
   typed fields, because an earlier version looked for a Portuguese word in the reply and lost its Yes
   and No buttons when the reply came in English.
   [chips.ts](src/components/chat/chips.ts),
   [test](src/components/chat/chips.test.ts "o texto da mensagem nunca cria botões")
2. **A lost answer never becomes a second request.** A retry carries the same id, so the API can return
   the answer it stored, and the screen says "No answer" instead of "Not sent", because the request may
   have been carried out.
   [store.ts](src/lib/conversation/store.ts),
   [retry test](src/lib/conversation/store.turns.test.ts "uma mensagem que falhou é reenviada com o mesmo id e vai para o fim da conversa"),
   [confirmation test](e2e/credit.spec.ts "sem resposta do servidor, a proposta continua e repetir usa o mesmo id")
3. **The conversation lives outside React, and ending it is final.** Changing the language unmounts the
   page without losing a message, and a reply that arrives after the end cannot bring back the previous
   customer's data.
   [store.ts](src/lib/conversation/store.ts),
   [language test](src/lib/conversation/store.turns.test.ts "manda o idioma atual da interface em cada turno"),
   [ending test](src/lib/conversation/store.test.ts "cancela a chamada em andamento")
4. **A sleeping API is a normal case.** The pages are built in advance, a scenario chosen too early
   starts by itself, and the timeouts grow from the inside out (50 s in the proxy, 60 s in the function,
   65 s in the browser), so the visitor gets the explanation and not a generic failure.
   [timeouts.ts](src/lib/proxy/timeouts.ts),
   [scenario test](src/lib/scenes/runner.test.ts "com o servidor dormindo, espera e entra sozinho, no idioma que a tela tiver"),
   [timeout test](src/lib/proxy/headers.test.ts "cada camada espera mais que a de dentro, e todas mais que o servidor leva para acordar")
5. **The API knows which visitor is calling, and the browser cannot forge it.** `/api` goes through a
   server route that drops every header outside a short list, then adds a shared secret and the address
   written by Vercel. Without it, one visitor could use up everybody's rate limit.
   [headers.ts](src/lib/proxy/headers.ts),
   [test](e2e/proxy.spec.ts "o pedido chega inteiro à API, sem o que o navegador tentou forjar")
6. **The site shows its own mistakes.** How it works lists sentences the rules still misread and says
   which figure to trust, because a page with only good numbers cannot be checked.
   [evalSummary.ts](src/components/how/evalSummary.ts),
   [list test](src/components/how/numbers.test.tsx "lista as frases erradas quando o relatório as traz"),
   [order test](src/components/how/numbers.test.tsx "todo conjunto não lido aparece, e o de quem nunca viu o projeto vem na frente")
7. **Input masks never move a digit.** `5/3/1990`, `1990-05-15` and `15051990` are all dates people
   type, so a test types birth dates from 1901 to 2015 in seven formats, one key at a time.
   [masks.ts](src/lib/masks.ts),
   [test](src/lib/masks.test.ts "nenhuma data de nascimento plausível muda de valor, em nenhum formato aceito")
8. **The content policy says what it does not stop.** Pages built in advance cannot carry a nonce, so
   inline scripts stay allowed, and the file explains what still holds and what does not.
   [next.config.mjs](next.config.mjs),
   [test](e2e/security.spec.ts "fetch, beacon, imagem, formulário e script de fora são barrados")
9. **The lab refuses to send a Social Security number.** The demo never asks for one, but people type what
   they are used to typing. The text stays in the field, the button waits, and the number does not leave the
   browser.
   [ssn.ts](src/lib/country/ssn.ts),
   [test](src/components/lab/GuardLab.test.tsx "um número de Social Security não sai do navegador, e o resto do texto fica no campo")

## Architecture

```mermaid
flowchart LR
    subgraph browser[Browser]
        pages["Pages in two languages,<br/>built in advance"] --- store["ConversationStore<br/>one per tab, outside React"]
        store --> wire["wire.ts<br/>checks every answer"]
    end
    wire -->|"/api, same origin"| proxy["Next.js route<br/>header list, visitor address, secret"]
    proxy --> api["Back end, FastAPI<br/>rules, credit policy, decision records"]
```

Next.js 16 (App Router), React 19, TypeScript, next-intl 4 and Tailwind CSS 3. Every text is in
[messages/](messages), with the same keys in both languages, and a
[test](src/i18n/messages.test.ts "têm as mesmas chaves nos dois idiomas") compares the two files.

## Run it locally

Start the [back end](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end) on port 8000.
It needs no API key. Then, with Node 24:

```bash
npm install
cp .env.example .env.local
npm run dev                  # http://localhost:3000
```

| Variable | Purpose |
|---|---|
| `BACKEND_URL` | Where the server forwards `/api`. A production build on Vercel fails without it |
| `PROXY_SECRET` | Proves to the API that a request came through this site. Same value on both sides, server only, empty on your machine |
| `NEXT_PUBLIC_SITE_URL` | Public address for share links. Vercel fills it in by itself |

## How it is measured

```bash
npm test                                 # unit tests (Vitest)
npx playwright install chromium webkit   # first time only
npm run test:e2e                         # browser tests (Playwright)
```

There are more than 800 unit tests and close to 200 browser runs, and each command prints today's count.
Every browser test runs in Chromium once in each language, and the ones about phones, sheets and focus run
again in WebKit, Safari's engine. The credit desk and How it works are checked at 320, 375, 768 and 1280 px,
in light and dark, for clipped content and with axe (WCAG 2.2 AA). CI runs all of it on every pull request,
split over five machines, with a dependency audit, lint, types and the build.

**The seam with the back end.** [realAnswers.ts](src/test/realAnswers.ts) holds real answers of the API,
recorded by a [script](scripts/record-answers.mjs). The type checker compares them with the types, and
[contract.test.ts](src/test/contract.test.ts) fails if a parser loses a field or a shared mock could not
have come from the API. `npm run contract:check`, also in CI, compares this repository with the back end's
`main`: the fields and codes of its OpenAPI document, the [scenarios](docs/scenarios.json) and the files
this site links to.

The limits:

- The chat was redesigned, and the browser tests of the old screen were removed. The new first screen, the
  guided examples and the decision in the conversation were checked by hand, and no browser test covers them.
- The browser tests use a simulated API, checked against the recorded answers. None of them talks to the
  real back end.
- WebKit in a test is Safari's engine, not Safari on an iPhone. No real iPhone or Android, no real screen
  reader.
- axe finds part of the accessibility problems, not all of them.
- [src/docs.test.ts](src/docs.test.ts) fails when a file, a test or a figure named on this page is gone.
  It cannot tell whether a sentence is still a good description.

How often the assistant understands people is measured in the back end, and the live page shows the same
report.

## Not built, on purpose

- **Credit math in the browser.** The simulator asks the API, because a second copy of the formula would
  one day disagree with the first.
- **A state, data or component library.** One conversation per tab fits in one class, and the native
  `<dialog>` already holds the focus and closes with Esc.

The back end explains why there is no token streaming, no agent framework and no invented figures.

## Demo only, and what a real bank would need

| Here | In a real bank |
|---|---|
| Sign-in with a CPF or a made-up Customer ID and a birth date, or one click on a fictional customer | Strong authentication, with at least a second factor |
| Whoever made the request can open the credit desk and decide it | A separate application, with staff sign-in and rules on who may decide what |
| An outside assistant connects over MCP with a token copied by hand, and only if the API has this turned on | OAuth, with consent on the bank's own page |
| A free API that sleeps and keeps sessions in memory: a restart ends every conversation | A server that stays up, with sessions in a shared store |
| The session id is in `sessionStorage`, where a script on the page could read it | An `HttpOnly` cookie, and a content policy with a nonce |
| The model's wording was never measured with a real model. The evaluations use none, or stand-ins that misbehave | An evaluation with the chosen model, before release and after every change of version |

## License

MIT
