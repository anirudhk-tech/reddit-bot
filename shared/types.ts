// Shared between the React frontend and the Express backend.
// These are the wire formats for /api/run, /api/recent, /api/providers.

/** One extracted finding. `source_url` must be a real Reddit permalink we fed the model. */
export interface Insight {
  title: string;
  detail: string;
  category: string;
  subreddit: string;
  source_url: string;
  evidence_quote: string;
}

/** Per-subreddit fetch outcome, surfaced in the debug panel. */
export interface SubFetchDebug {
  subreddit: string; // normalized (no r/)
  postCount: number;
  commentCount: number;
  error?: string;
}

/** Everything needed to understand and reproduce a run. Debuggability first. */
export interface DebugInfo {
  provider: string;
  model?: string;
  normalizedSubreddits: string[];
  perSub: SubFetchDebug[];
  systemInstruction?: string;
  promptSent?: string; // exact user-content sent to the model
  rawModelOutput?: string; // raw JSON string the model returned
  sourceUrlWarnings: string[]; // source_urls the model emitted that we never provided
  timings: Record<string, number>; // ms per phase
  notes: string[];
}

export interface RunRequest {
  subreddits: string; // raw string exactly as typed, e.g. "r/startups, r/SaaS"
  prompt: string;
  provider: string;
}

export interface RunResponse {
  insights: Insight[];
  debug: DebugInfo;
}

export interface ProviderInfo {
  id: string;
  label: string;
  available: boolean; // e.g. is the API key configured?
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/** One log line. Server logs stream over SSE; client logs are added locally. */
export interface LogEntry {
  id: number; // positive for server entries, negative for client-side entries
  ts: number; // epoch ms
  level: LogLevel;
  scope: string; // api | reddit | llm | parse | db | ui
  msg: string;
}
