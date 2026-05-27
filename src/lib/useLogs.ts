import { useCallback, useEffect, useRef, useState } from 'react';
import type { LogEntry, LogLevel } from '../../shared/types';

/**
 * Subscribes to the server's SSE log stream and lets the UI add its own lines.
 * Server entries have positive ids; client entries use negative ids so React
 * keys never collide. Logs are append-only, so render order == arrival order.
 */
export function useLogs() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [connected, setConnected] = useState(false);
  const clientSeq = useRef(0);

  useEffect(() => {
    const es = new EventSource('/api/logs');
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (e) => {
      try {
        const entry = JSON.parse(e.data) as LogEntry;
        setLogs((prev) => [...prev, entry]);
      } catch {
        /* ignore keep-alive comments */
      }
    };
    return () => es.close();
  }, []);

  const clientLog = useCallback((level: LogLevel, msg: string) => {
    const entry: LogEntry = { id: --clientSeq.current, ts: Date.now(), level, scope: 'ui', msg };
    setLogs((prev) => [...prev, entry]);
  }, []);

  const clear = useCallback(() => setLogs([]), []);

  return { logs, connected, clientLog, clear };
}
