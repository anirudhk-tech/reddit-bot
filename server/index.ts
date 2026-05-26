// Load .env before anything reads process.env. (Our imports don't read env at
// load time, so ESM import hoisting is fine here; providers read keys lazily.)
try {
  process.loadEnvFile();
} catch {
  // No .env file — that's fine until you actually call a provider.
}

import express from 'express';
import { CONFIG } from './config';
import { recordRecentInput, listRecentInputs } from './db';
import type { ProviderInfo, RunRequest, RunResponse } from '../shared/types';

const app = express();
app.use(express.json());

// Tiny request log — debuggability first.
app.use((req, _res, next) => {
  console.log(`[api] ${req.method} ${req.url}`);
  next();
});

app.get('/api/recent', (_req, res) => {
  res.json(listRecentInputs());
});

app.get('/api/providers', (_req, res) => {
  // Step 3 replaces this with the real provider registry.
  const providers: ProviderInfo[] = [
    {
      id: 'gemini',
      label: `Gemini (${CONFIG.GEMINI_MODEL})`,
      available: Boolean(process.env.GEMINI_API_KEY),
    },
  ];
  res.json(providers);
});

// STUB for Step 1 — wired to Reddit in Step 2, to the LLM in Step 3.
app.post('/api/run', (req, res) => {
  const { subreddits, prompt, provider } = req.body as RunRequest;
  recordRecentInput(subreddits);

  const response: RunResponse = {
    insights: [
      {
        title: 'Stubbed insight (Step 1)',
        detail:
          'Placeholder data so the whole UI is clickable before Reddit and Gemini are wired in.',
        category: 'demo',
        subreddit: 'r/example',
        source_url: 'https://www.reddit.com/r/example/comments/abc123/example_thread/',
        evidence_quote: 'I really wish there was a tool that did X.',
      },
    ],
    debug: {
      provider,
      normalizedSubreddits: [],
      perSub: [],
      promptSent: prompt,
      sourceUrlWarnings: [],
      timings: {},
      notes: ['STUB response — /api/run is not yet wired to Reddit or the LLM.'],
    },
  };
  res.json(response);
});

app.listen(CONFIG.PORT, () => {
  console.log(`[api] listening on http://localhost:${CONFIG.PORT}`);
});
