import type { SubredditData } from './reddit';

// Our own strict wrapper, prepended regardless of the user's prompt. This is what
// turns the LLM from a chatbot into a JSON extraction function with cited sources.
export const SYSTEM_INSTRUCTION = `You are a data extraction function, not a chatbot.
You are given Reddit posts and comments plus a research instruction.

Rules:
- Use ONLY the provided Reddit data. Do not use outside knowledge or assumptions.
- Every insight MUST set "source_url" to a URL copied VERBATIM from a "SOURCE:" line in the data. Never invent, shorten, paraphrase, or merge URLs.
- Prefer the most specific source: cite the comment's SOURCE when the insight comes from a comment, the post's SOURCE when it comes from the post.
- "evidence_quote" must be a short verbatim snippet from the same item the source_url points to.
- "subreddit" must be the r/... the item came from.
- If the data does not support an insight, omit it. Returning fewer (or zero) insights is correct; fabricating is not.
- Output ONLY JSON that matches the schema. No prose, no markdown fences.`;

/** Serialize fetched data with explicit SOURCE markers the model is told to copy. */
export function serializeData(data: SubredditData[]): string {
  const lines: string[] = [];
  for (const sub of data) {
    lines.push(`### r/${sub.subreddit}`);
    for (const post of sub.posts) {
      lines.push('');
      lines.push(`POST: ${post.title}  (score ${post.score})`);
      lines.push(`SOURCE: ${post.permalink}`);
      if (post.selftext) lines.push(`BODY: ${post.selftext}`);
      for (const c of post.comments) {
        lines.push(`  COMMENT (score ${c.score}): ${c.body}`);
        lines.push(`  SOURCE: ${c.permalink}`);
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function buildUserPrompt(userPrompt: string, data: SubredditData[]): string {
  return [
    'RESEARCH INSTRUCTION:',
    userPrompt.trim(),
    '',
    'REDDIT DATA (cite the SOURCE urls exactly):',
    serializeData(data),
  ].join('\n');
}

/** Every permalink we actually sent — used to flag hallucinated source_urls. */
export function collectPermalinks(data: SubredditData[]): Set<string> {
  const urls = new Set<string>();
  for (const sub of data) {
    for (const post of sub.posts) {
      if (post.permalink) urls.add(post.permalink);
      for (const c of post.comments) if (c.permalink) urls.add(c.permalink);
    }
  }
  return urls;
}
