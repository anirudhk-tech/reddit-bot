import type { Response } from 'express';
import type { LogEntry, LogLevel } from '../shared/types';

// Central logger: every line goes to (1) the terminal and (2) all connected
// SSE clients, and is kept in a ring buffer so a freshly opened log panel
// replays recent history instead of starting blank.

const BUFFER_MAX = 500;
const buffer: LogEntry[] = [];
const clients = new Set<Response>();
let seq = 0;

function send(res: Response, entry: LogEntry): void {
  try {
    res.write(`data: ${JSON.stringify(entry)}\n\n`);
  } catch {
    clients.delete(res);
  }
}

function emit(level: LogLevel, scope: string, msg: string): void {
  const entry: LogEntry = { id: ++seq, ts: Date.now(), level, scope, msg };
  buffer.push(entry);
  if (buffer.length > BUFFER_MAX) buffer.shift();

  const line = `[${scope}] ${msg}`;
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);

  for (const res of clients) send(res, entry);
}

export const log = {
  debug: (scope: string, msg: string) => emit('debug', scope, msg),
  info: (scope: string, msg: string) => emit('info', scope, msg),
  warn: (scope: string, msg: string) => emit('warn', scope, msg),
  error: (scope: string, msg: string) => emit('error', scope, msg),
};

export function addLogClient(res: Response): void {
  clients.add(res);
  for (const entry of buffer) send(res, entry); // replay history
}

export function removeLogClient(res: Response): void {
  clients.delete(res);
}
