import { CONFIG } from './config';
import { log } from './logger';

export interface RedditComment {
  body: string;
  permalink: string; // full https URL
  score: number;
  author: string;
}

export interface RedditPost {
  id: string;
  title: string;
  selftext: string;
  permalink: string; // full https URL
  score: number;
  numComments: number;
  author: string;
  comments: RedditComment[];
}

export interface SubredditData {
  subreddit: string; // normalized (no r/)
  posts: RedditPost[];
}

const BASE = 'https://www.reddit.com';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fullUrl(permalink: string): string {
  if (!permalink) return '';
  return permalink.startsWith('http') ? permalink : `${BASE}${permalink}`;
}

function truncate(s: string, max: number): string {
  if (!s) return '';
  return s.length <= max ? s : `${s.slice(0, max)}…`;
}

/**
 * "r/Foo, bar , , R/Foo" -> ["Foo", "bar"]
 * Strips the r/ prefix, trims, drops blanks, dedupes (case-insensitive), preserves order.
 * The raw typed string is what we store in `recent_inputs`; this is only for building URLs.
 */
export function normalizeSubreddits(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const name = part
      .trim()
      .replace(/^\/?r\//i, '') // leading r/ or /r/
      .replace(/\/+$/, '') // trailing slashes
      .trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

/** Run async `fn` over `items` with at most `limit` in flight. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx]);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);
  return results;
}

/** GET JSON with a real User-Agent and retry/backoff on 429 + 5xx. */
async function getJson(url: string, attempt = 0): Promise<unknown> {
  const res = await fetch(url, { headers: { 'User-Agent': CONFIG.USER_AGENT } });

  if ((res.status === 429 || res.status >= 500) && attempt < 3) {
    const retryAfter = Number(res.headers.get('retry-after'));
    const waitMs = retryAfter > 0 ? retryAfter * 1000 : 600 * 2 ** attempt;
    log.warn('reddit', `HTTP ${res.status} on ${url.replace(BASE, '')} — retry ${attempt + 1}/3 in ${waitMs}ms`);
    await sleep(waitMs);
    return getJson(url, attempt + 1);
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    // Reddit occasionally returns an HTML block/ratelimit page with a 200.
    throw new Error(`Non-JSON response (status ${res.status}): ${text.slice(0, 120)}`);
  }
}

async function fetchComments(sub: string, postId: string): Promise<RedditComment[]> {
  const url = `${BASE}/r/${encodeURIComponent(sub)}/comments/${encodeURIComponent(postId)}.json?sort=top&limit=${CONFIG.COMMENTS_PER_POST}`;
  const data = await getJson(url);
  // Comments endpoint returns [postListing, commentListing].
  const commentListing = Array.isArray(data) ? (data[1] as any) : null;
  const children = commentListing?.data?.children ?? [];

  const comments: RedditComment[] = [];
  for (const child of children) {
    if (child?.kind !== 't1') continue; // skip "more" stubs and non-comments
    const c = child.data;
    if (!c?.body) continue;
    comments.push({
      body: truncate(c.body, CONFIG.MAX_COMMENT_CHARS),
      permalink: fullUrl(c.permalink ?? ''),
      score: c.score ?? 0,
      author: c.author ?? '',
    });
    if (comments.length >= CONFIG.COMMENTS_PER_POST) break;
  }
  return comments;
}

/** Fetch the top posts for one subreddit plus the top comments within each. */
export async function fetchSubredditData(sub: string): Promise<SubredditData> {
  const topUrl = `${BASE}/r/${encodeURIComponent(sub)}/top.json?t=${CONFIG.TIME_FILTER}&limit=${CONFIG.POSTS_PER_SUB}`;
  const listing = (await getJson(topUrl)) as any;
  const children = listing?.data?.children ?? [];

  const posts: RedditPost[] = children
    .map((child: any) => child?.data)
    .filter(Boolean)
    .map((d: any) => ({
      id: d.id,
      title: d.title ?? '',
      selftext: truncate(d.selftext ?? '', CONFIG.MAX_SELFTEXT_CHARS),
      permalink: fullUrl(d.permalink ?? ''),
      score: d.score ?? 0,
      numComments: d.num_comments ?? 0,
      author: d.author ?? '',
      comments: [] as RedditComment[],
    }));

  // Comments need one request per post; cap concurrency to stay polite to Reddit.
  await mapLimit(posts, 4, async (post) => {
    try {
      post.comments = await fetchComments(sub, post.id);
    } catch {
      post.comments = []; // a post's comments failing shouldn't sink the whole sub
    }
  });

  return { subreddit: sub, posts };
}
