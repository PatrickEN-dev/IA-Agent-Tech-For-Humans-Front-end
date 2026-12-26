# Banco Ágil: Front End

**English** · [Português](README.pt-BR.md)

[![CI](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml/badge.svg)](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Front-end/actions/workflows/ci.yml)

Chat interface for a fictional bank's AI assistant. The conversation logic lives in the
[back end](https://github.com/PatrickEN-dev/IA-Agent-Tech-For-Humans-Back-end) (Python, FastAPI);
this app renders it.

**[Live demo](https://ia-agent-tech-for-humans-frontend.vercel.app/)** (the interface is in
Portuguese). Click a demo customer to log in; no account is needed. The API sleeps when idle, so
the first load can take about a minute.

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · Axios · Vitest · Playwright

## How it works

- Every message goes to the back end, which answers with the text, the conversation `state` and the
  `available_actions`. The interface follows them: quick replies, placeholder, mobile keyboard,
  progress bar and end-of-service screen all come from that response.
- Next.js proxies `/api/*` to the back end, so the browser never makes a cross-origin call.
- **Cold starts are expected.** The first request waits up to 60 seconds and is tried three times,
  and after four seconds the customer is told that the server is starting.
- **Errors become plain sentences.** HTTP failures, including FastAPI's list-shaped 422 details, are
  shown as messages in the chat, and the conversation can continue.
- **Reloading keeps the conversation.** The session id is kept in `sessionStorage` and resumed.
  Ending the service discards the session and its token.

## Tests

```bash
npm test                          # 24 unit tests (Vitest)
npx playwright install chromium   # first time only
npm run test:e2e                  # 9 browser tests (Playwright)
```

CI runs lint, type check, unit tests, build and the browser tests on every pull request. The browser
tests mock the API inside the page, so they need neither the back end nor the network. They cover
one-click login, mobile layout, the cold-start notice, recovery after failed attempts, a rejected
message, and discarding the credential when the service ends.

## Run it locally

Requires Node 20 and the back end running on port 8000.

```bash
npm install
cp .env.example .env.local   # BACKEND_URL=http://localhost:8000
npm run dev                  # http://localhost:3000
```

| Variable | Default | Purpose |
|---|---|---|
| `BACKEND_URL` | `http://localhost:8000` | Back-end URL used by the Next.js proxy |
| `NEXT_PUBLIC_API_URL` | `/api` | Base path for browser calls (keeps the proxy) |
| `NEXT_PUBLIC_API_TIMEOUT` | `30000` | Message timeout in ms (the first request waits at least 60 s) |

## Project structure

```
src/
  app/               layout and the single page
  components/chat/   conversation, input, quick replies, progress, session panel
  components/ui/     button, avatar, wordmark
  hooks/useChat.ts   conversation state, startup retries, sending messages
  services/          API client and session storage
  types/             API contracts, same states as the back end
e2e/                 browser tests and mocked API responses
```

The [Portuguese README](README.pt-BR.md) also describes the visual design.

## License

MIT
