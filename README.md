# Reddit Research Dashboard

Local dev dashboard: give it a **prompt** + **subreddits**, it pulls the top posts and top
comments from each, feeds them to an LLM under a strict JSON contract, and renders insights where
**every insight links back to the exact Reddit permalink it came from**.

Priorities: clarity → debuggability → simple UI. The LLM is treated as a JSON function, not a chatbot.

## Setup

```bash
cp .env.example .env        # then paste your Gemini key (https://aistudio.google.com/apikey)
pnpm install
pnpm dev                    # web on :5173, api on :3000 (one command)
```

Open http://localhost:5173. (Without a key the UI still runs; runs fetch Reddit and show the
assembled prompt in the debug panel, but the LLM call reports "GEMINI_API_KEY is not set".)

## How it works

- **Frontend** (`src/`, React + TS, Vite) talks only to `/api/*`, which Vite proxies to Express.
- **Backend** (`server/`, Express via `tsx`):
  - `reddit.ts` — public `.json` fetch (no auth) behind `fetchSubredditData()`, with retry/backoff.
  - `prompt.ts` — the strict system instruction + serialized data with `SOURCE:` markers.
  - `providers/` — pluggable `AIProvider` registry; `gemini.ts` uses structured JSON output.
  - `db.ts` — SQLite (`data/reddit-bot.db`) for the 5 most recent inputs (`UNIQUE`, deduped).
  - `index.ts` — `/api/run` pipeline: fetch → build prompt → provider → parse → validate source_urls.

## Customizing

- **Presets** (the named prompt buttons): edit `src/config/presets.ts`.
- **Volume / model** (posts per sub, comments per post, time filter, Gemini model): `server/config.ts`.
- **AI providers:** Gemini and OpenAI ship in `server/providers/`. The dropdown lists every
  registered provider and disables any whose API key is missing. To add another (Ollama, …),
  implement `AIProvider` and register it in `server/providers/index.ts` — nothing else changes.

## Endpoints

- `GET  /api/recent` → up to 5 recent raw input strings, newest first.
- `GET  /api/providers` → available AI providers for the dropdown.
- `POST /api/run` `{ subreddits, prompt, provider }` → `{ insights, debug }`. Per-sub fetch errors and
  hallucinated `source_url`s are surfaced in `debug`, not thrown.
