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
import { log, addLogClient, removeLogClient } from './logger';
import type { DebugInfo, Insight, RunRequest, RunResponse, SubFetchDebug } from '../shared/types';

const app = express();
app.use(express.json({ limit: '1mb' }));

// Log every request (except the log stream itself, to avoid noise).
app.use((req, _res, next) => {
  if (req.url !== '/api/logs') log.info('api', `${req.method} ${req.url}`);
  next();
});

app.get('/api/recent', (_req, res) => {
  res.json(listRecentInputs());
});

app.get('/api/providers', (_req, res) => {
  res.json(listProviders());
});

// Server-Sent Events stream of all server-side log lines. The UI's log panel
// connects here; on connect it gets the recent buffer replayed.
app.get('/api/logs', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });
  res.flushHeaders?.();
  res.write('retry: 2000\n\n');
  addLogClient(res);

  const ping = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      /* client gone */
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(ping);
    removeLogClient(res);
  });
});

app.post('/api/run', async (req, res) => {
  const { subreddits, prompt, provider } = req.body as RunRequest;
  const timings: Record<string, number> = {};
  const notes: string[] = [];

  // Persist the raw typed string (UNIQUE-deduped, kept to 5) for the Recent chips.
  recordRecentInput(subreddits);

  const subs = normalizeSubreddits(subreddits ?? '');
  log.info('api', `run: subs=[${subs.join(', ')}] provider=${provider}`);
  if (subs.length === 0) {
    log.warn('api', 'run rejected: no valid subreddits');
    res.status(400).json({ error: 'No valid subreddits. Enter at least one, e.g. "r/startups".' });
    return;
  }

  // 1) Fetch Reddit — per-sub failures are recorded but never abort the run.
  const tFetch = Date.now();
  const perSub: SubFetchDebug[] = [];
  const data: SubredditData[] = [];
  for (const sub of subs) {
    log.info('reddit', `fetching r/${sub} (top ${CONFIG.POSTS_PER_SUB}, ${CONFIG.TIME_FILTER})…`);
    try {
      const d = await fetchSubredditData(sub);
      const commentCount = d.posts.reduce((n, p) => n + p.comments.length, 0);
      log.info('reddit', `r/${sub}: ${d.posts.length} posts, ${commentCount} comments`);
      perSub.push({ subreddit: sub, postCount: d.posts.length, commentCount });
      data.push(d);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      log.error('reddit', `r/${sub} failed: ${msg}`);
      perSub.push({ subreddit: sub, postCount: 0, commentCount: 0, error: msg });
    }
  }
  timings.fetchMs = Date.now() - tFetch;
  log.info('reddit', `fetch complete in ${timings.fetchMs}ms`);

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
    log.warn('api', 'no posts fetched from any subreddit — aborting before LLM');
    notes.push('No posts fetched from any subreddit — see per-sub errors above.');
    res.json({ insights: [], debug: baseDebug } satisfies RunResponse);
    return;
  }

  // 2) Build the strict prompt (recorded in debug so you can see exactly what was sent).
  const userPrompt = buildUserPrompt(prompt, data);
  baseDebug.systemInstruction = SYSTEM_INSTRUCTION;
  baseDebug.promptSent = userPrompt;
  log.info('llm', `prompt assembled: ${userPrompt.length} chars across ${data.length} sub(s)`);

  // 3) Call the LLM. On failure, still return 200 with the prompt visible in debug.
  let rawText = '';
  try {
    const ai = getProvider(provider);
    log.info('llm', `calling ${ai.label}…`);
    const tLLM = Date.now();
    const result = await ai.summarize({ systemInstruction: SYSTEM_INSTRUCTION, userPrompt });
    timings.llmMs = Date.now() - tLLM;
    rawText = result.rawText;
    baseDebug.model = result.model;
    baseDebug.rawModelOutput = rawText;
    log.info('llm', `${provider} responded in ${timings.llmMs}ms (${rawText.length} chars)`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    log.error('llm', `provider error: ${msg}`);
    notes.push(`Provider error: ${msg}`);
    res.json({ insights: [], debug: baseDebug } satisfies RunResponse);
    return;
  }

  // 4) Parse + validate every source_url against the links we actually provided.
  let insights: Insight[] = [];
  try {
    const parsed = JSON.parse(rawText) as { insights?: Insight[] };
    insights = Array.isArray(parsed.insights) ? parsed.insights : [];
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    log.error('parse', `model output was not valid JSON: ${msg}`);
    notes.push(`Model output was not valid JSON: ${msg}`);
  }

  const known = collectPermalinks(data);
  const sourceUrlWarnings = insights
    .map((it) => it.source_url)
    .filter((url) => url && !known.has(url));

  log.info('parse', `parsed ${insights.length} insight(s)`);
  notes.push(`Parsed ${insights.length} insight(s).`);
  if (sourceUrlWarnings.length > 0) {
    log.warn('parse', `${sourceUrlWarnings.length} insight(s) cite a URL we never provided`);
    notes.push(`${sourceUrlWarnings.length} insight(s) cite a URL we never provided (flagged).`);
  }

  res.json({ insights, debug: { ...baseDebug, sourceUrlWarnings } } satisfies RunResponse);
});

app.listen(CONFIG.PORT, () => {
  log.info('api', `listening on http://localhost:${CONFIG.PORT}`);
});
