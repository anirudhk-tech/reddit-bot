// Load .env before anything reads process.env. (Our imports don't read env at
// load time — providers read keys lazily — so ESM import hoisting is fine here.)
try {
  process.loadEnvFile();
} catch {
  // No .env file — fine until you actually call a provider.
}

import express from 'express';
import { CONFIG } from './config';
import { recordRecentInput, listRecentInputs } from './db';
import { fetchSubredditData, normalizeSubreddits, type SubredditData } from './reddit';
import { buildUserPrompt, collectPermalinks, SYSTEM_INSTRUCTION } from './prompt';
import { getProvider, listProviders } from './providers/index';
import type { DebugInfo, Insight, RunRequest, RunResponse, SubFetchDebug } from '../shared/types';

const app = express();
app.use(express.json({ limit: '1mb' }));

// Tiny request log — debuggability first.
app.use((req, _res, next) => {
  console.log(`[api] ${req.method} ${req.url}`);
  next();
});

app.get('/api/recent', (_req, res) => {
  res.json(listRecentInputs());
});

app.get('/api/providers', (_req, res) => {
  res.json(listProviders());
});

app.post('/api/run', async (req, res) => {
  const { subreddits, prompt, provider } = req.body as RunRequest;
  const timings: Record<string, number> = {};
  const notes: string[] = [];

  // Persist the raw typed string (UNIQUE-deduped, kept to 5) for the Recent chips.
  recordRecentInput(subreddits);

  const subs = normalizeSubreddits(subreddits ?? '');
  if (subs.length === 0) {
    res.status(400).json({ error: 'No valid subreddits. Enter at least one, e.g. "r/startups".' });
    return;
  }

  // 1) Fetch Reddit — per-sub failures are recorded but never abort the run.
  const tFetch = Date.now();
  const perSub: SubFetchDebug[] = [];
  const data: SubredditData[] = [];
  for (const sub of subs) {
    try {
      const d = await fetchSubredditData(sub);
      perSub.push({
        subreddit: sub,
        postCount: d.posts.length,
        commentCount: d.posts.reduce((n, p) => n + p.comments.length, 0),
      });
      data.push(d);
    } catch (e) {
      perSub.push({
        subreddit: sub,
        postCount: 0,
        commentCount: 0,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }
  timings.fetchMs = Date.now() - tFetch;

  const baseDebug: DebugInfo = {
    provider,
    normalizedSubreddits: subs,
    perSub,
    sourceUrlWarnings: [],
    timings,
    notes,
  };

  const totalPosts = data.reduce((n, s) => n + s.posts.length, 0);
  if (totalPosts === 0) {
    notes.push('No posts fetched from any subreddit — see per-sub errors above.');
    res.json({ insights: [], debug: baseDebug } satisfies RunResponse);
    return;
  }

  // 2) Build the strict prompt (recorded in debug so you can see exactly what was sent).
  const userPrompt = buildUserPrompt(prompt, data);
  baseDebug.systemInstruction = SYSTEM_INSTRUCTION;
  baseDebug.promptSent = userPrompt;

  // 3) Call the LLM. On failure, still return 200 with the prompt visible in debug.
  let rawText = '';
  try {
    const ai = getProvider(provider);
    const tLLM = Date.now();
    const result = await ai.summarize({ systemInstruction: SYSTEM_INSTRUCTION, userPrompt });
    timings.llmMs = Date.now() - tLLM;
    rawText = result.rawText;
    baseDebug.model = result.model;
    baseDebug.rawModelOutput = rawText;
  } catch (e) {
    notes.push(`Provider error: ${e instanceof Error ? e.message : String(e)}`);
    res.json({ insights: [], debug: baseDebug } satisfies RunResponse);
    return;
  }

  // 4) Parse + validate every source_url against the links we actually provided.
  let insights: Insight[] = [];
  try {
    const parsed = JSON.parse(rawText) as { insights?: Insight[] };
    insights = Array.isArray(parsed.insights) ? parsed.insights : [];
  } catch (e) {
    notes.push(`Model output was not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
  }

  const known = collectPermalinks(data);
  const sourceUrlWarnings = insights
    .map((it) => it.source_url)
    .filter((url) => url && !known.has(url));

  notes.push(`Parsed ${insights.length} insight(s).`);
  if (sourceUrlWarnings.length > 0) {
    notes.push(`${sourceUrlWarnings.length} insight(s) cite a URL we never provided (flagged).`);
  }

  res.json({ insights, debug: { ...baseDebug, sourceUrlWarnings } } satisfies RunResponse);
});

app.listen(CONFIG.PORT, () => {
  console.log(`[api] listening on http://localhost:${CONFIG.PORT}`);
});
