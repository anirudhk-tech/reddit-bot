import type { Insight } from '../../shared/types';

interface Props {
  insights: Insight[];
  warnings: string[]; // source_urls flagged as not-in-provided-set
}

export function ResultsList({ insights, warnings }: Props) {
  if (insights.length === 0) {
    return <p className="empty">No insights yet. Enter subreddits + a prompt and hit Run.</p>;
  }
  const flagged = new Set(warnings);
  return (
    <div className="results">
      {insights.map((it, i) => {
        const suspect = flagged.has(it.source_url);
        return (
          <article className="card" key={i}>
            <div className="card-head">
              <h3>{it.title}</h3>
              {it.category && <span className="badge">{it.category}</span>}
            </div>
            <p className="detail">{it.detail}</p>
            {it.evidence_quote && <blockquote>“{it.evidence_quote}”</blockquote>}
            <div className="card-foot">
              <span className="sub">{it.subreddit}</span>
              <a
                href={it.source_url}
                target="_blank"
                rel="noreferrer"
                className={suspect ? 'source source-warn' : 'source'}
              >
                {suspect ? '⚠ source (unverified link)' : 'source ↗'}
              </a>
            </div>
          </article>
        );
      })}
    </div>
  );
}
