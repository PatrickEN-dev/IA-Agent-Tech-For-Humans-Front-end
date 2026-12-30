# Banco Ágil: Front End

**English** · [Português](README.pt-BR.md)

[![CI](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml/badge.svg)](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml)

Chat interface for a fictional bank's AI assistant, in Portuguese and English. The conversation logic
lives in the [back end](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end) (Python,
FastAPI); this app renders it.

**[Live demo](https://ia-agent-tech-for-humans-frontend.vercel.app/)**. It opens in your browser's
language; no account is needed. The API sleeps when idle and takes about 35 seconds to wake up.

Three guided scenarios are the quickest way in. Each link opens one directly:

| Scenario | What it shows |
|---|---|
| [`/en?scene=denial`](https://ia-agent-tech-for-humans-frontend.vercel.app/en?scene=denial) | A request is denied, with the rule that said no and what would change the result |
| [`/en?scene=review`](https://ia-agent-tech-for-humans-frontend.vercel.app/en?scene=review) | A request goes to a person, and you become the credit analyst who decides it |
| [`/en?scene=cost`](https://ia-agent-tech-for-humans-frontend.vercel.app/en?scene=cost) | What decided each answer, how long it took and what it cost |

Two more pages: [`/en/how-it-works`](https://ia-agent-tech-for-humans-frontend.vercel.app/en/how-it-works)
explains the architecture with live numbers and lets you try to fool the output guard, and
[`/en/review`](https://ia-agent-tech-for-humans-frontend.vercel.app/en/review) is the credit desk.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · next-intl 4 · Tailwind CSS 3 · Vitest ·
Playwright

## Decisions worth reading

- **The interface never reads the assistant's sentences.** Buttons, input mask, keyboard and progress
  come from typed fields (`state`, `expects`, `pending_offer`, `proposed_action`,
  `available_actions`). An earlier version looked for the word "deseja" to show Yes and No, and
  stopped working the moment a reply came in English.
- **The conversation lives outside React.** Switching language changes the route and unmounts the
  page, so state in a component would be lost with it. `ConversationStore` is one plain object per
  tab, which also makes the races testable without a browser.
- **Ending a conversation is final.** Each one has an epoch and an abort signal. A reply that arrives
  after the end cannot bring the previous customer's data back.
- **A failed message can be sent again safely.** The retry reuses the same `client_message_id`, so the
  server returns the stored answer instead of acting twice. When no answer came, the screen says "No
  answer" and not "Not sent", because the request may have been carried out.
- **Masks respect what you typed.** `5/3/1990`, `1990-05-15` and `15051990` are all read as dates, and
  no digit changes place. The tests type every case key by key.
- **Pages are prerendered in both languages**, so the screen opens while the API is still waking up.
  That rules out a nonce-based Content-Security-Policy. The static policy, and what it does and does
  not cover, is explained in [next.config.mjs](next.config.mjs).
- **The API knows who is calling, and the browser cannot lie about it.** `/api` goes through a
  [server route](src/lib/proxy/forward.ts) that drops everything outside an allowlist of headers, then
  adds a shared secret and the visitor's address as written by Vercel. Without it, all visitors would
  reach the API from one address and share one rate limit.
- **Timeouts are ordered from the inside out.** The proxy gives up at 50 s, the function would be stopped
  at 60 s and the browser waits 65 s, so a sleeping API is reported as "still starting" and not as a
  generic failure. The numbers are explained in [timeouts.ts](src/lib/proxy/timeouts.ts).
- **The network is not trusted.** A 200 that is not the expected JSON becomes an ordinary error with a
  retry. Fields that an older back end does not send are completed in one place, `wire.ts`.

## Tests

```bash
npm test                          # 723 unit tests (Vitest)
npx playwright install chromium   # first time only
npm run test:e2e                  # 201 browser tests, each in both languages (Playwright)
```

CI runs a dependency audit, lint, type check, unit tests, build and the browser tests on every pull
request. The browser tests mock the API inside the page with the contract's own types, so they need
neither the back end nor the network. The proxy is the exception: it runs on the real Next server
against a fake API in `e2e/upstream.mjs`. The suite covers the scenarios, the credit cards and the
analyst desk, language switching, reloading, session expiry, late replies, retries, focus, the content
policy, and the layout at 320, 375, 768 and 1280 px in light and dark, checked with axe.

**The seam with the back end.** `src/test/realAnswers.ts` holds real answers of the API, one per endpoint
and state. The type checker compares them with `src/types/`, and `src/test/contract.test.ts` checks that
the parsers lose nothing and that every shared mock looks like a real answer. `npm run contract:check`
(also in CI) compares this repository with the back end's `main`: the fields and codes of its OpenAPI
document, `docs/scenarios.json` and the files the page links to. When the API changes, start it in demo
mode with `MCP_ENABLED=true` and run `npm run contract:record -- http://127.0.0.1:8000`.

Not covered: the real back end, real iOS and Android devices, and real screen readers.

## Run it locally

Requires Node 24 (see `.nvmrc`) and the back end running on port 8000.

```bash
npm install
cp .env.example .env.local   # BACKEND_URL=http://localhost:8000
npm run dev                  # http://localhost:3000
```

| Variable | Default | Purpose |
|---|---|---|
| `BACKEND_URL` | `http://localhost:8000` | Where the server forwards `/api`. Required in production: the build fails without it. On Vercel, a change applies from the next deployment. |
| `PROXY_SECRET` | empty | Proves to the back end that a request came through this site, so it can count the rate limit per visitor. Same value on both sides. Server only: never prefix it with `NEXT_PUBLIC_`. Leave it empty locally. |
| `NEXT_PUBLIC_SITE_URL` | detected on Vercel | Public address, for canonical and share links |

## Project structure

```
messages/                 every customer-facing text, pt-BR.json and en.json, same keys
src/
  proxy.ts                picks the language on "/", leaves /api alone
  i18n/                   locales, navigation, page metadata
  app/[locale]/           chat, /how-it-works, /review, layout, crash screen, share image
  app/api/[...path]/      the route that forwards /api to the back end
  components/chat/        conversation, input, chips, progress, session panel
  components/chat/AnswerCards.tsx   the one place where a card under an answer is added
  components/entry/       first screen and scenario guide
  components/credit/      decision, confirmation and what-if cards
  components/trace/       what decided each answer
  components/review/      the credit desk
  lib/conversation/       store, response parsing, failures, what each state expects
  lib/scenes/             the scenario runner
  lib/proxy/              what crosses between the browser and the API
  lib/                    fetch client, masks, formatting, theme
  services/               API calls
  types/api.ts            the HTTP contract
e2e/                      browser tests, the mocked API and the fake upstream
```

**To add a text**, add the key to both files in `messages/`. The keys are typed, a test compares the two
catalogues, and ESLint rejects fixed text in JSX, `aria-label` and `placeholder` included.

## License

MIT
