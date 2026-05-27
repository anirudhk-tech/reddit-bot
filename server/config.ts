// Tunable knobs. Lower the volume if you hit Reddit rate limits or Gemini free-tier caps.
export const CONFIG = {
  // Reddit fetch volume
  POSTS_PER_SUB: 10,
  COMMENTS_PER_POST: 8,
  TIME_FILTER: 'week' as 'hour' | 'day' | 'week' | 'month' | 'year' | 'all',
  MAX_SELFTEXT_CHARS: 1500,
  MAX_COMMENT_CHARS: 600,

  // LLM
  GEMINI_MODEL: 'gemini-2.5-flash',
  OPENAI_MODEL: 'gpt-4o-mini',

  // HTTP
  USER_AGENT: 'reddit-bot/0.1 (local research dashboard)',
  PORT: 3000,
};
