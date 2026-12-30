# Banco Ágil: Front End

**English** · [Português](README.pt-BR.md)

[![CI](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml/badge.svg)](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml)

Chat interface for a fictional bank's AI assistant, in Portuguese and English. The conversation logic
lives in the [back end](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end) (Python,
FastAPI); this app renders it.

**[Live demo](https://ia-agent-tech-for-humans-frontend.vercel.app/)**. It opens in your browser's
language. Click a demo customer to log in; no account is needed. The API sleeps when idle, so the first
load can take about a minute.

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
- **The network is not trusted.** A 200 that is not the expected JSON becomes an ordinary error with a
  retry. Fields that an older back end does not send are completed in one place, `wire.ts`.

## Tests

```bash
npm test                          # 270 unit tests (Vitest)
npx playwright install chromium   # first time only
npm run test:e2e                  # 63 browser tests, each in both languages (Playwright)
```

CI runs a dependency audit, lint, type check, unit tests, build and the browser tests on every pull
request. The browser tests mock the API inside the page with the contract's own types, so they need
neither the back end nor the network. They cover login in one click, language switching, reloading,
session expiry, late replies, retries, focus, the content policy, and the layout at 320, 375,
768 and 1280 px in light and dark, checked with axe.

Not covered: real iOS and Android devices, and real screen readers.

## Run it locally

Requires Node 24 (see `.nvmrc`) and the back end running on port 8000.

```bash
npm install
cp .env.example .env.local   # BACKEND_URL=http://localhost:8000
npm run dev                  # http://localhost:3000
```

| Variable | Default | Purpose |
|---|---|---|
| `BACKEND_URL` | `http://localhost:8000` | Back-end URL used by the `/api` proxy. Read at build time: changing it needs a new build. Required for a production deployment on Vercel. |
| `NEXT_PUBLIC_API_URL` | `/api` | Base path for browser calls (keeps the proxy) |
| `NEXT_PUBLIC_API_TIMEOUT` | `60000` | How long to wait for an answer, in ms. Waking the free server takes about a minute. |
| `NEXT_PUBLIC_SITE_URL` | detected on Vercel | Public address, for canonical and share links |

## Project structure

```
messages/                 every customer-facing text, pt-BR.json and en.json, same keys
src/
  proxy.ts                picks the language on "/", leaves /api alone
  i18n/                   locales, navigation, page metadata
  app/[locale]/           layout, chat page, 404, crash screen, share image
  components/chat/        conversation, input, chips, progress, session panel
  components/chat/AnswerCards.tsx   the one place where a card under an answer is added
  lib/conversation/       store, response parsing, failures, what each state expects
  lib/                    fetch client, masks, formatting, theme
  services/               API calls
  types/api.ts            the HTTP contract
e2e/                      browser tests and the mocked API
```

**To add a text**, add the key to both files in `messages/`. The keys are typed, a test compares the two
catalogues, and ESLint rejects fixed text in JSX, `aria-label` and `placeholder` included.

## License

MIT
