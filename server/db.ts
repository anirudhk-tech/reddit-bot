import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const DB_PATH = resolve(process.cwd(), 'data', 'reddit-bot.db');
mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS recent_inputs (
    id         INTEGER PRIMARY KEY,
    value      TEXT UNIQUE NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

const MAX_RECENT = 5;

// UNIQUE(value) means re-running the same input string updates its timestamp
// instead of creating a duplicate — so the same subs never appear twice.
const upsertStmt = db.prepare(`
  INSERT INTO recent_inputs (value, created_at)
  VALUES (@value, @created_at)
  ON CONFLICT(value) DO UPDATE SET created_at = excluded.created_at
`);

const pruneStmt = db.prepare(`
  DELETE FROM recent_inputs
  WHERE id NOT IN (
    SELECT id FROM recent_inputs ORDER BY created_at DESC LIMIT ${MAX_RECENT}
  )
`);

const listStmt = db.prepare(`
  SELECT value FROM recent_inputs ORDER BY created_at DESC LIMIT ${MAX_RECENT}
`);

export function recordRecentInput(value: string): void {
  const trimmed = value.trim();
  if (!trimmed) return;
  upsertStmt.run({ value: trimmed, created_at: Date.now() });
  pruneStmt.run();
}

export function listRecentInputs(): string[] {
  return (listStmt.all() as { value: string }[]).map((r) => r.value);
}
