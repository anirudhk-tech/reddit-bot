import { useState, type ReactNode } from 'react';
import type { DebugInfo } from '../../shared/types';

interface Props {
  debug: DebugInfo | null;
}

export function DebugPanel({ debug }: Props) {
  const [open, setOpen] = useState(false);
  if (!debug) return null;
  return (
    <section className="debug">
      <button type="button" className="debug-toggle" onClick={() => setOpen(!open)}>
        {open ? '▾' : '▸'} Debug
        {debug.notes.length > 0 ? ` — ${debug.notes.join('; ')}` : ''}
      </button>
      {open && (
        <div className="debug-body">
          <Row label="Provider">
            {debug.provider}
            {debug.model ? ` · ${debug.model}` : ''}
          </Row>
          <Row label="Normalized subs">{debug.normalizedSubreddits.join(', ') || '—'}</Row>
          {debug.perSub.length > 0 && (
            <Row label="Per-sub fetch">
              <ul className="mono">
                {debug.perSub.map((s) => (
                  <li key={s.subreddit}>
                    {s.subreddit}: {s.postCount} posts, {s.commentCount} comments
                    {s.error ? ` — ERROR: ${s.error}` : ''}
                  </li>
                ))}
              </ul>
            </Row>
          )}
          {Object.keys(debug.timings).length > 0 && (
            <Row label="Timings (ms)">
              <span className="mono">
                {Object.entries(debug.timings)
                  .map(([k, v]) => `${k}=${v}`)
                  .join('   ')}
              </span>
            </Row>
          )}
          {debug.sourceUrlWarnings.length > 0 && (
            <Row label="⚠ Unverified source_urls">
              <ul className="mono">
                {debug.sourceUrlWarnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </Row>
          )}
          {debug.systemInstruction && (
            <Row label="System instruction">
              <pre>{debug.systemInstruction}</pre>
            </Row>
          )}
          {debug.promptSent && (
            <Row label="Prompt sent">
              <pre>{debug.promptSent}</pre>
            </Row>
          )}
          {debug.rawModelOutput && (
            <Row label="Raw model output">
              <pre>{debug.rawModelOutput}</pre>
            </Row>
          )}
        </div>
      )}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="debug-row">
      <div className="debug-label">{label}</div>
      <div className="debug-value">{children}</div>
    </div>
  );
}
