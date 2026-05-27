import { useEffect, useRef } from 'react';
import type { LogEntry } from '../../shared/types';

interface Props {
  logs: LogEntry[];
  connected: boolean;
  onClear: () => void;
}

function fmtTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

export function LogPanel({ logs, connected, onClear }: Props) {
  const bodyRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the newest line (only this panel scrolls, not the page).
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logs.length]);

  return (
    <aside className="logs">
      <div className="logs-head">
        <span className={'logs-dot' + (connected ? ' on' : '')} title={connected ? 'streaming' : 'disconnected'} />
        <span className="logs-title">Logs</span>
        <span className="logs-count">{logs.length}</span>
        <button type="button" className="logs-clear" onClick={onClear}>
          clear
        </button>
      </div>
      <div className="logs-body" ref={bodyRef}>
        {logs.length === 0 ? (
          <div className="logs-empty">waiting for activity…</div>
        ) : (
          logs.map((l, i) => (
            <div key={i} className={`logline lvl-${l.level}`}>
              <span className="log-ts">{fmtTime(l.ts)}</span>
              <span className="log-scope">{l.scope}</span>
              <span className="log-msg">{l.msg}</span>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
